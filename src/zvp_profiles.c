#include "zvp_profiles.h"
#include "zvp_i18n.h"
#include <stdio.h>
#include <string.h>

/* Default enum constants kept local so zvp_profiles builds cleanly under any feature subset */
#define ZVP_PROF_ASPECT_PRESET_16_9  5u
#define ZVP_PROF_ASPECT_PRESET_4_5   10u
#define ZVP_PROF_ASPECT_PRESET_9_16  11u
#define ZVP_PROF_ASPECT_STYLE_FRAME  0u
#define ZVP_PROF_ASPECT_STYLE_DIM45  1u
#define ZVP_PROF_ASPECT_GUIDE_BORDER 1u
#define ZVP_PROF_ASPECT_GUIDE_THIRDS 2u
#define ZVP_PROF_ASPECT_GUIDE_TIKTOK 3u
#define ZVP_PROF_RECLOCK_OFF         0u
#define ZVP_PROF_RECLOCK_BOTH        3u
#define ZVP_PROF_HIRES_49K_200M      4u
#define ZVP_PROF_HIRES_HD_8B420_100M 8u
#define ZVP_PROF_OPENGATE_OFF        0u
#define ZVP_PROF_OPENGATE_BIN_30P    5u

/* Match the v1.1.3 and v1.1.4 default catalogs by their stable look IDs.
 * A custom SD pack keeps its own slot numbers, never this permutation. */
static const uint8_t s_v3_slots[] = {
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
    25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
    37, 38, 39, 40, 41, 42, 43, 58, 44, 45, 46, 47,
    48, 49, 50, 51, 52, 53, 54, 55, 56, 59, 60, 61,
    62, 63, 64, 65, 66, 67, 24, 68, 57,
};

uint32_t zvp_profile_lut_slot(uint32_t stored, uint32_t digest)
{
    return digest == ZVP_PROFILE_V3_DIGEST && stored < sizeof(s_v3_slots)
               ? s_v3_slots[stored] : stored;
}

uint32_t zvp_profile_lut_store(uint32_t slot, uint32_t digest)
{
    if (digest == ZVP_PROFILE_V3_DIGEST) {
        for (uint32_t i = 0u; i < sizeof(s_v3_slots); ++i) {
            if (s_v3_slots[i] == slot) return i;
        }
    }
    return slot;
}

void zvp_profiles_init_defaults(zvp_profiles_store_t *st)
{
    if (!st) {
        return;
    }
    memset(st, 0, sizeof(*st));
    st->magic = ZVP_PROFILES_MAGIC;
    st->version = ZVP_PROFILES_VERSION;
    st->active_slot = ZVP_PROFILE_AUTO_NONE;
    st->auto_restore_slot = ZVP_PROFILE_AUTO_NONE;

    /* Slot 0: TikTok Vertical (9:16 + TikTok Safe + Rec Lock BOTH + Full-FOV Binning 1080p 8b 420 100M + Tally) */
    st->slots[0].valid = 1u;
    snprintf(st->slots[0].name, sizeof(st->slots[0].name), "%s",
             ZVP_TR("TikTok竖屏", "TikTok Vert", "TikTok Doc", "TikTok縦", "TikTok", "TikTok", "TikTok豎屏"));
    st->slots[0].lut_sel = 0u;
    st->slots[0].aspect_enabled = 1u;
    st->slots[0].aspect_preset = ZVP_PROF_ASPECT_PRESET_9_16;
    st->slots[0].aspect_style = ZVP_PROF_ASPECT_STYLE_DIM45;
    st->slots[0].aspect_guide = ZVP_PROF_ASPECT_GUIDE_TIKTOK;
    st->slots[0].rec_lock_mode = ZVP_PROF_RECLOCK_BOTH;
    st->slots[0].hires_mode = ZVP_PROF_HIRES_HD_8B420_100M;
    st->slots[0].opengate_mode = ZVP_PROF_OPENGATE_BIN_30P;
    st->slots[0].rec_tally_enabled = 1u;
    st->slots[0].skip_sq_enabled = 1u;
    st->slots[0].wifi_share_enabled = 0u;

    /* Slot 1: Portrait (4:5 + Rule of 3rds + Stock Video) */
    st->slots[1].valid = 1u;
    snprintf(st->slots[1].name, sizeof(st->slots[1].name), "%s",
             ZVP_TR("人像摄影", "Portrait", "Chan Dung", "ポートレート", "บุคคล", "Potret", "人像攝影"));
    st->slots[1].lut_sel = 0u;
    st->slots[1].aspect_enabled = 1u;
    st->slots[1].aspect_preset = ZVP_PROF_ASPECT_PRESET_4_5;
    st->slots[1].aspect_style = ZVP_PROF_ASPECT_STYLE_DIM45;
    st->slots[1].aspect_guide = ZVP_PROF_ASPECT_GUIDE_THIRDS;
    st->slots[1].rec_lock_mode = ZVP_PROF_RECLOCK_OFF;
    st->slots[1].hires_mode = 0u;
    st->slots[1].opengate_mode = ZVP_PROF_OPENGATE_OFF;
    st->slots[1].rec_tally_enabled = 1u;
    st->slots[1].skip_sq_enabled = 1u;
    st->slots[1].wifi_share_enabled = 0u;

    /* Slot 2: Cinema 10-bit 4:2:2 (16:9 + Frame + Rec Lock BOTH + 4.9K 200M + Tally) */
    st->slots[2].valid = 1u;
    snprintf(st->slots[2].name, sizeof(st->slots[2].name), "%s",
             ZVP_TR("10位录制", "10-bit Rec", "Quay 10-bit", "10bit録画", "10-bit", "10-bit", "10位錄製"));
    st->slots[2].lut_sel = 0u;
    st->slots[2].aspect_enabled = 1u;
    st->slots[2].aspect_preset = ZVP_PROF_ASPECT_PRESET_16_9;
    st->slots[2].aspect_style = ZVP_PROF_ASPECT_STYLE_FRAME;
    st->slots[2].aspect_guide = ZVP_PROF_ASPECT_GUIDE_BORDER;
    st->slots[2].rec_lock_mode = ZVP_PROF_RECLOCK_BOTH;
    st->slots[2].hires_mode = ZVP_PROF_HIRES_49K_200M;
    st->slots[2].opengate_mode = ZVP_PROF_OPENGATE_OFF;
    st->slots[2].rec_tally_enabled = 1u;
    st->slots[2].skip_sq_enabled = 1u;
    st->slots[2].wifi_share_enabled = 0u;

    /* Slot 3: Custom (clean defaults, ready to save current settings) */
    st->slots[3].valid = 1u;
    snprintf(st->slots[3].name, sizeof(st->slots[3].name), "%s",
             ZVP_TR("自定义", "Custom", "Tuy Chinh", "カスタム", "กำหนดเอง", "Kustom", "自訂"));
    st->slots[3].rec_tally_enabled = 1u;
    st->slots[3].skip_sq_enabled = 0u;
    st->slots[3].wifi_share_enabled = 0u;
}

bool zvp_profiles_sanitize(zvp_profiles_store_t *st)
{
    if (!st) {
        return false;
    }
    bool changed = false;
    if (st->magic != ZVP_PROFILES_MAGIC || st->version != ZVP_PROFILES_VERSION) {
        zvp_profiles_init_defaults(st);
        return true;
    }
    if (st->active_slot >= ZVP_PROFILE_SLOT_COUNT && st->active_slot != ZVP_PROFILE_AUTO_NONE) {
        st->active_slot = ZVP_PROFILE_AUTO_NONE;
        changed = true;
    }
    if (st->auto_restore_slot >= ZVP_PROFILE_SLOT_COUNT && st->auto_restore_slot != ZVP_PROFILE_AUTO_NONE) {
        st->auto_restore_slot = ZVP_PROFILE_AUTO_NONE;
        changed = true;
    }
    for (uint32_t i = 0u; i < ZVP_PROFILE_SLOT_COUNT; ++i) {
        zvp_scene_profile_t *s = &st->slots[i];
        s->name[sizeof(s->name) - 1u] = '\0';
        if (s->name[0] == '\0') {
            snprintf(s->name, sizeof(s->name), "Slot %u", (unsigned)(i + 1u));
            changed = true;
        }
        if (s->aspect_preset >= 12u) {
            s->aspect_preset = ZVP_PROF_ASPECT_PRESET_9_16;
            changed = true;
        }
        if (s->aspect_style >= 4u) {
            s->aspect_style = ZVP_PROF_ASPECT_STYLE_DIM45;
            changed = true;
        }
        if (s->aspect_guide >= 5u) {
            s->aspect_guide = ZVP_PROF_ASPECT_GUIDE_BORDER;
            changed = true;
        }
        if (s->rec_lock_mode >= 4u) {
            s->rec_lock_mode = ZVP_PROF_RECLOCK_OFF;
            changed = true;
        }
        if (s->hires_mode >= 19u) {
            s->hires_mode = 0u;
            changed = true;
        }
        if (s->opengate_mode > 6u) {
            s->opengate_mode = 0u;
            changed = true;
        }
        if (s->zoom_w_func >= 28u) {
            s->zoom_w_func = 0u;
            changed = true;
        }
        if (s->zoom_t_func >= 28u) {
            s->zoom_t_func = 0u;
            changed = true;
        }
        s->aspect_enabled = s->aspect_enabled ? 1u : 0u;
        s->rec_tally_enabled = s->rec_tally_enabled ? 1u : 0u;
        s->skip_sq_enabled = s->skip_sq_enabled ? 1u : 0u;
        s->wifi_share_enabled = s->wifi_share_enabled ? 1u : 0u;
    }
    return changed;
}

int zvp_profiles_load_buf(zvp_profiles_store_t *st, const void *buf, size_t len)
{
    if (!st || !buf || len != sizeof(*st)) {
        return -1;
    }
    zvp_profiles_store_t tmp;
    memcpy(&tmp, buf, sizeof(tmp));
    if (tmp.magic != ZVP_PROFILES_MAGIC || tmp.version != ZVP_PROFILES_VERSION) {
        return -2;
    }
    (void)zvp_profiles_sanitize(&tmp);
    *st = tmp;
    return 0;
}

size_t zvp_profiles_save_buf(const zvp_profiles_store_t *st, void *buf, size_t cap)
{
    if (!st || !buf || cap < sizeof(*st)) {
        return 0u;
    }
    memcpy(buf, st, sizeof(*st));
    return sizeof(*st);
}
