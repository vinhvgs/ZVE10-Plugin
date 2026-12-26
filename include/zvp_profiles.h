#ifndef ZVP_PROFILES_H
#define ZVP_PROFILES_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define ZVP_PROFILES_PATH       "/setting/zvp/zvp_profiles.bin"
#define ZVP_PROFILES_MAGIC      0x50524F46u /* "PROF" */
#define ZVP_PROFILES_VERSION    1u
#define ZVP_PROFILE_SLOT_COUNT  4u
#define ZVP_PROFILE_AUTO_NONE   0xFFu

typedef struct zvp_scene_profile {
    uint8_t  valid;
    char     name[32];
    uint32_t lut_sel;
    uint8_t  aspect_enabled;
    uint8_t  aspect_preset;
    uint8_t  aspect_style;
    uint8_t  aspect_guide;
    uint8_t  rec_lock_mode;
    uint8_t  hires_mode;
    uint8_t  opengate_mode;
    uint8_t  zoom_w_func;
    uint8_t  zoom_t_func;
    uint8_t  rec_tally_enabled;
    uint8_t  skip_sq_enabled;
    uint8_t  wifi_share_enabled;
} zvp_scene_profile_t;

typedef struct zvp_profiles_store {
    uint32_t magic;
    uint32_t version;
    uint8_t  active_slot;
    uint8_t  auto_restore_slot;
    uint8_t  reserved[2];
    zvp_scene_profile_t slots[ZVP_PROFILE_SLOT_COUNT];
} zvp_profiles_store_t;

void   zvp_profiles_init_defaults(zvp_profiles_store_t *st);
bool   zvp_profiles_sanitize(zvp_profiles_store_t *st);
int    zvp_profiles_load_buf(zvp_profiles_store_t *st, const void *buf, size_t len);
size_t zvp_profiles_save_buf(const zvp_profiles_store_t *st, void *buf, size_t cap);

#ifdef __cplusplus
}
#endif

#endif /* ZVP_PROFILES_H */
