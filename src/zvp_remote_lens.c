#include "zvp_runtime.h"
#include "zvp_remote_lens.h"
#include "hal/zvp_hal.h"
#include <errno.h>
#include <pthread.h>
#include <stdio.h>
#include <string.h>

typedef enum { NO_OP, NEAR_STEP, FAR_STEP, LOCK_WB, UNLOCK_WB } lens_op_t;
typedef struct {
    int seq, rc, mode, bar, wb, kelvin, awb, focal, step;
    bool ready, can_step, can_awb, rec;
    uint64_t sampled;
} lens_snapshot_t;
static struct {
    pthread_mutex_t mutex;
    lens_snapshot_t view;
    lens_op_t op;
    uint64_t queued;
    int seq;
    bool requested;
} lens = {.mutex = PTHREAD_MUTEX_INITIALIZER};

bool zvp_lens_request(const char *op, int32_t seq)
{
    lens_op_t action = !strcmp(op,"near") ? NEAR_STEP : !strcmp(op,"far") ? FAR_STEP :
                       !strcmp(op,"lock") ? LOCK_WB : !strcmp(op,"unlock") ? UNLOCK_WB : NO_OP;
    if (!action || seq <= 0) return false;
    uint64_t now = zvp_monotonic_ms();
    pthread_mutex_lock(&lens.mutex);
    const lens_snapshot_t *v = &lens.view;
    bool ok = !lens.op && v->ready && now >= v->sampled && now-v->sampled <= 4000u &&
              seq != v->seq && (action <= FAR_STEP ? v->can_step : v->can_awb);
    if (ok) { lens.op=action; lens.queued=now; lens.seq=seq; }
    pthread_mutex_unlock(&lens.mutex);
    return ok;
}

size_t zvp_lens_json(char *out, size_t cap)
{
    pthread_mutex_lock(&lens.mutex);
    lens.requested=true;
    lens_snapshot_t v=lens.view;
    pthread_mutex_unlock(&lens.mutex);
    uint64_t now=zvp_monotonic_ms();
    bool fresh=v.sampled && now>=v.sampled && now-v.sampled<=4000u;
    int n=snprintf(out,cap,"{\"ok\":true,\"fresh\":%d,\"ready\":%d,\"rec\":%d,\"mode\":%d,\"bar\":%d,"
                   "\"focal\":%d,\"step\":%d,\"wb\":%d,\"kelvin\":%d,\"awb\":%d,\"can_step\":%d,"
                   "\"can_awb\":%d,\"last\":%d,\"rc\":%d}",fresh,fresh&&v.ready,v.rec,v.mode,v.bar,
                   v.focal,v.step,v.wb,v.kelvin,v.awb,fresh&&v.can_step,fresh&&v.can_awb,v.seq,v.rc);
    return n>0 && (size_t)n<cap ? (size_t)n : 0u;
}

void zvp_lens_tick(uint64_t now)
{
    zvp_runtime_t *rt=zvp_runtime_get();
    if (!rt || !rt->share.http_running) return;
    static uint64_t next;
    if (now<next && next-now<=100u) return;
    next=now+100u;
    pthread_mutex_lock(&lens.mutex);
    lens_op_t op=lens.op;
    lens_snapshot_t old=lens.view;
    if (!op && (!lens.requested || (old.sampled && now>=old.sampled && now-old.sampled<600u))) {
        pthread_mutex_unlock(&lens.mutex);return;
    }
    lens.requested=false;
    int seq=lens.seq;
    uint64_t queued=lens.queued;
    pthread_mutex_unlock(&lens.mutex);
    lens_snapshot_t v={.seq=old.seq,.rc=old.rc,.awb=-1,.bar=-1};
    bool safe=rt->guard_cleared && !zvp_runtime_is_power_quiescing() &&
              (!rt->wake_quiet_until_ms || now>=rt->wake_quiet_until_ms+1200u);
    if (safe && zvp_hal_capture_state_available()) {
        v.sampled=now;
        v.rec=zvp_hal_is_movie_recording();
        v.ready=!v.rec && !zvp_hal_is_playback_open() && !rt->input.menu_visible &&
                !rt->input.lut_drawer_open && !rt->input.mode_dial_visible && !rt->input.mode_dial_applying &&
                !rt->remote_seq_kind && !__atomic_load_n(&rt->remote_cmd_pending,__ATOMIC_ACQUIRE);
#if ZVP_FEAT_LUT
        if (zvp_runtime_color_busy() || rt->lut.fine_editing) v.ready=false;
#endif
#if ZVP_FEAT_FILM_BRACKET
        if (zvp_fbrk_is_active(&rt->fbrk)) v.ready=false;
#endif
#if ZVP_FEAT_FOCUS_BRACKET
        zvp_fb_ctx_t *fb=&rt->fb;
        if (zvp_fb_is_running(fb) || fb->preset_add_pending) v.ready=false;
        if (v.ready && zvp_fb_poll_lens(fb,now) && !fb->lens.in_playback) {
            v.focal=(int)fb->lens.focal_x10;
            v.mode=fb->lens.focus_mode_valid ? fb->lens.focus_mode : 0;
            v.bar=fb->lens.mf_bar_valid ? fb->lens.mf_bar_val : -1;
            v.step=fb->cfg.step_size;
            v.can_step=fb->lens.has_electronic_lens && v.mode==ZVP_FB_FOCUS_MODE_MF &&
                       fb->state==ZVP_FB_STATE_IDLE && !fb->homing && !fb->auto_bracket &&
                       !fb->auto_three && !fb->preset_active && !fb->manual_step_pending;
        }
#endif
#if ZVP_FEAT_REC_LOCK
        zvp_rec_lock_ctx_t *rl=&rt->rec_lock;
        if (v.ready && rl->initialized) {
            zvp_wb_state_t wb={0};
            if (zvp_bridge_wb_read(&wb) && wb.valid && wb.mode!=17) {
                v.wb=wb.mode; v.kelvin=wb.kelvin;
            }
            int hw=rl->ops.get_awbl ? rl->ops.get_awbl() : -1;
            v.awb=hw==ZVP_RECLOCK_AWBL_ON ? 1 : hw==ZVP_RECLOCK_AWBL_OFF ? 0 : -1;
            v.can_awb=!rl->rec_awb_locked && !rl->prev_recording && !rl->settle_check_pending &&
                       ((rl->manual_awb_locked && v.awb==1) || (!rl->manual_awb_locked && v.awb==0 && v.wb==ZVP_RECLOCK_WB_MODE_AUTO));
        }
#endif
    }
    if (op) {
        v.seq=seq; v.rc=-EBUSY;
        if (v.ready && now>=queued && now-queued<=1500u) {
#if ZVP_FEAT_FOCUS_BRACKET
            if (op<=FAR_STEP && v.can_step) {
                /* Never switch AF to MF, even if the mode changes between the two lens reads. */
                zvp_fb_ctx_t *fb=&rt->fb;
                v.rc=zvp_fb_step_mf_only(fb,op==NEAR_STEP ? ZVP_FB_DIR_FAR_TO_NEAR : ZVP_FB_DIR_NEAR_TO_FAR,now);
                if (!v.rc && !zvp_fb_is_running(fb)) v.rc=-ERANGE;
            }
#endif
#if ZVP_FEAT_REC_LOCK
            if (op>=LOCK_WB && v.can_awb) {
                bool want=op==LOCK_WB;
                int rc=(v.awb==(int)want) ? 0 : zvp_rec_lock_toggle_manual_awb(&rt->rec_lock,now);
                v.rc=rc<0 ? rc : 0;
                if (rc>=0) zvp_ui_sync_overlay(&rt->ui);
            }
#endif
        }
        v.can_step=v.can_awb=false;
    }
    pthread_mutex_lock(&lens.mutex);
    lens.view=v;
    if (op) { lens.op=NO_OP; lens.requested=true; }
    pthread_mutex_unlock(&lens.mutex);
}
