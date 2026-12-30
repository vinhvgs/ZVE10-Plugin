/* Included by zvp_entry.c only when LUT and file sharing are enabled.
 * Reuse remote_cmd_pending: 1 reserves the mailbox, 2 is a normal command,
 * 3 a color command. Hold 3 through native execution AND snapshot publication. */
#include <pthread.h>
#define COLOR_PENDING 3u
#define COLOR_LEASE_MS 40000u
static pthread_mutex_t color_lock = PTHREAD_MUTEX_INITIALIZER;
static zvp_color_snapshot_t color_snapshot;
static zvp_color_request_t color_request;
static uint32_t color_request_epoch;
static uint64_t color_request_ms;

/* UI thread only. Never hold color_lock during hardware or filesystem I/O. */
static struct {
    int32_t owner, last, rc;
    uint32_t slot, digest, epoch;
    char key[ZVP_LUT_ID_BYTES];
    uint64_t touched;
    bool dirty;
} color_edit;

void zvp_runtime_color_snapshot(zvp_color_snapshot_t *out)
{
    pthread_mutex_lock(&color_lock);
    *out = color_snapshot;
    pthread_mutex_unlock(&color_lock);
}

bool zvp_runtime_color_busy(void)
{
    pthread_mutex_lock(&color_lock);
    bool busy = color_snapshot.owner != 0 ||
                __atomic_load_n(&g_rt.remote_cmd_pending, __ATOMIC_ACQUIRE) == COLOR_PENDING;
    pthread_mutex_unlock(&color_lock);
    return busy;
}

bool zvp_runtime_enqueue_color(const zvp_color_request_t *r)
{
    if (r->seq <= 0 || r->owner <= 0 || r->slot <= 0 || !r->key[0] ||
        (unsigned)r->op > ZVP_COLOR_KEEP || zvp_runtime_is_power_quiescing()) return false;
    uint32_t expected = 0u;
    if (!__atomic_compare_exchange_n(&g_rt.remote_cmd_pending, &expected, 1u,
                                     false, __ATOMIC_ACQ_REL, __ATOMIC_RELAXED)) return false;
    zvp_color_snapshot_t s;
    zvp_runtime_color_snapshot(&s);
    bool valid = !s.blocked && s.slot == r->slot && strcmp(s.key, r->key) == 0 &&
                 (s.owner ? s.owner == r->owner :
                  (r->op == ZVP_COLOR_PREVIEW || r->op == ZVP_COLOR_RESET));
    if (r->op == ZVP_COLOR_PREVIEW) {
        valid = valid && (unsigned)r->param < ZVP_LUT_PARAM_COUNT &&
                r->value >= s.params[r->param].min && r->value <= s.params[r->param].max;
    }
    if (valid) {
        color_request = *r;
        color_request_epoch = __atomic_load_n(&g_rt.power_resume_seq, __ATOMIC_ACQUIRE);
        color_request_ms = zvp_monotonic_ms();
    }
    __atomic_store_n(&g_rt.remote_cmd_pending, valid ? COLOR_PENDING : 0u, __ATOMIC_RELEASE);
    return valid;
}

static bool color_blocked(uint64_t now)
{
    return !g_rt.guard_cleared || zvp_runtime_is_power_quiescing() ||
           now < g_rt.wake_quiet_until_ms || g_rt.lut.preview_hold || g_rt.lut_resume_pending ||
           g_rt.lut.power_quiesced || g_rt.lut.pal_override_active ||
           g_rt.input.lut_drawer_open || g_rt.input.menu_visible || g_rt.input.playback_active ||
           g_rt.input.mode_dial_visible || g_rt.input.mode_dial_applying || g_rt.remote_seq_kind ||
#if ZVP_FEAT_PALETTE
           g_rt.palette.enabled || !zvp_palette_is_neutral(&g_rt.palette) ||
#endif
#if ZVP_FEAT_FOCUS_BRACKET
           zvp_fb_is_running(&g_rt.fb) || g_rt.fb.preset_add_pending ||
#endif
#if ZVP_FEAT_FILM_BRACKET
           zvp_fbrk_is_active(&g_rt.fbrk) ||
#endif
           (g_rt.lut.fine_editing && !color_edit.owner);
}

static bool color_matches(uint32_t slot, const char *key)
{
    const zvp_lut_ctx_t *lut = &g_rt.lut;
    return lut->initialized && lut->bundle_ready && slot && slot < ZVP_LUT_NUM_SLOTS &&
           slot < lut->num_slots && slot == lut->active_sel && !strcmp(lut->look_ids[slot], key);
}

static void color_publish(uint64_t now)
{
    const zvp_lut_ctx_t *lut = &g_rt.lut;
    zvp_color_snapshot_t s = { .owner = color_edit.owner, .last = color_edit.last,
                               .rc = color_edit.rc, .blocked = color_blocked(now) };
    uint32_t slot = lut->active_sel;
    if (lut->initialized && lut->bundle_ready && slot && slot < lut->num_slots &&
        slot < ZVP_LUT_NUM_SLOTS && (!lut->fine_editing || lut->fine_sel == slot)) {
        s.slot = (int32_t)slot;
        memcpy(s.key, lut->look_ids[slot], sizeof(s.key) - 1u);
        memcpy(s.name, lut->look_names[slot], sizeof(s.name) - 1u);
        for (unsigned i = 0; i < ZVP_LUT_PARAM_COUNT; ++i) {
            zvp_color_param_t *p = &s.params[i];
            if (zvp_lut_get_param_bounds(lut, (zvp_lut_param_t)i, &p->value, &p->min,
                                         &p->max, &p->zero, NULL) != 0) {
                s.blocked = true;
                s.slot = 0;
                s.key[0] = s.name[0] = '\0';
                break;
            }
        }
    }
    pthread_mutex_lock(&color_lock);
    color_snapshot = s;
    pthread_mutex_unlock(&color_lock);
}

static bool color_owns_native(void)
{
    return g_rt.lut.fine_editing && g_rt.lut.fine_sel == color_edit.slot &&
           g_rt.lut.bundle_digest == color_edit.digest && color_matches(color_edit.slot, color_edit.key);
}

static int color_restore(void)
{
    if (!color_owns_native()) {
        color_edit.owner = 0;
        return -ESTALE;
    }
    if (zvp_runtime_is_power_quiescing()) return -EBUSY;
    zvp_lut_ctx_t *lut = &g_rt.lut;
    if (lut->power_quiesced || lut->preview_hold || g_rt.lut_resume_pending ||
        zvp_monotonic_ms() < g_rt.wake_quiet_until_ms) {
        /* Native cancel would rewrite SHM during wake. Restore only RAM;
         * the existing resume watchdog reapplies this slot after quiet time. */
        uint32_t i = color_edit.slot;
        lut->adjust[i] = lut->fine_saved_adjust;
        lut->ext_adjust[i] = lut->fine_saved_ext;
        lut->sharpness[i] = lut->fine_saved_sharpness;
        lut->grain[i] = lut->fine_saved_grain;
        lut->soft[i] = lut->fine_saved_soft;
        lut->fine_editing = false;
        lut->fine_sel = 0u;
        lut->cfg_dirty = color_edit.dirty;
        color_edit.owner = 0;
        g_rt.lut_resume_pending = true;
        g_rt.lut_resume_retry_left = 6u;
        return 0;
    }
    int rc = zvp_lut_cancel_fine_tune(lut);
    if (!rc) {
        g_rt.lut.cfg_dirty = color_edit.dirty;
        color_edit.owner = 0;
        if (lut->hook_installed && lut->last_apply_rc != 0) {
            g_rt.lut_resume_pending = true;
            g_rt.lut_resume_retry_left = 6u;
            rc = lut->last_apply_rc;
        }
    }
    return rc;
}

static int color_execute(const zvp_color_request_t *r, uint64_t now, uint32_t epoch)
{
    zvp_lut_ctx_t *lut = &g_rt.lut;
    if (color_blocked(now) || epoch != color_request_epoch ||
        (now >= color_request_ms && now - color_request_ms >= COLOR_LEASE_MS)) return -EBUSY;
    if (!color_matches((uint32_t)r->slot, r->key)) return -ESTALE;
    if (color_edit.owner) {
        if (r->owner != color_edit.owner || !color_owns_native()) return -EBUSY;
    } else {
        if (r->op != ZVP_COLOR_PREVIEW && r->op != ZVP_COLOR_RESET) return -ESTALE;
        color_edit.dirty = lut->cfg_dirty;
        int rc = zvp_lut_begin_fine_tune(lut, (uint32_t)r->slot);
        if (rc) return rc;
        color_edit.owner = r->owner;
        color_edit.slot = lut->active_sel;
        color_edit.digest = lut->bundle_digest;
        color_edit.epoch = epoch;
        memcpy(color_edit.key, r->key, sizeof(color_edit.key));
    }
    color_edit.touched = now;
    if (zvp_runtime_is_power_quiescing()) return -EBUSY;
    switch (r->op) {
    case ZVP_COLOR_KEEP: return 0;
    case ZVP_COLOR_CANCEL: return color_restore();
    case ZVP_COLOR_SAVE: {
        /* Native commit clears fine_editing even on write failure. Keep the
         * original backup available for retry/cancel; never auto-flush it. */
        lut->last_cfg_rc = -EIO;
        int rc = zvp_lut_commit_fine_tune(lut);
        if (rc) {
            lut->fine_editing = true;
            lut->fine_sel = color_edit.slot;
        } else color_edit.owner = 0;
        return rc;
    }
    case ZVP_COLOR_RESET: {
        int rc = zvp_lut_reset_fine_tune_draft(lut);
        lut->cfg_dirty = color_edit.dirty;
        return rc;
    }
    case ZVP_COLOR_PREVIEW: return zvp_lut_set_param_value(lut, (zvp_lut_param_t)r->param, r->value);
    default: return -EINVAL;
    }
}

static void color_tick(uint64_t now)
{
    bool pending = __atomic_load_n(&g_rt.remote_cmd_pending, __ATOMIC_ACQUIRE) == COLOR_PENDING;
    if (!pending && !color_edit.owner && !g_rt.share.http_running && !g_rt.share.desired_enabled) return;
    uint32_t epoch = __atomic_load_n(&g_rt.power_resume_seq, __ATOMIC_ACQUIRE);
    bool expired = color_edit.owner && (now < color_edit.touched ||
                   now - color_edit.touched >= COLOR_LEASE_MS || epoch != color_edit.epoch);
    bool interrupted = color_edit.owner && (expired || !color_owns_native() || color_blocked(now));
    if (interrupted && !zvp_runtime_is_power_quiescing()) {
        int rc = color_restore();
        color_edit.rc = rc ? rc : (expired ? -ETIMEDOUT : -ECANCELED);
    }
    if (pending) {
        color_edit.last = color_request.seq;
        color_edit.rc = interrupted ? -EBUSY : color_execute(&color_request, now, epoch);
    }
    color_publish(now);
    if (pending) __atomic_store_n(&g_rt.remote_cmd_pending, 0u, __ATOMIC_RELEASE);
}
