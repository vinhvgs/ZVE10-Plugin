#include "zvp_ui_internal.h"
#if ZVP_FEAT_WIFI_SHELL
#include "../hal/zvp_hal.h"
#define ZVP_WS_UI_AUTO_FLAG "/log/zvp_wifi_shell.auto"
#endif

typedef struct zvp_sys_ui_ctx {
    lv_obj_t *main_view;
    lv_obj_t *prof_view;
    bool      prof_open;
    bool      prof_quick_mode;

    lv_obj_t *card_flip;
    lv_obj_t *badge_flip;
    lv_obj_t *lbl_flip_badge;
    lv_obj_t *lbl_flip_desc;

    lv_obj_t *card_temp;
    lv_obj_t *badge_temp;
    lv_obj_t *lbl_temp_badge;

    lv_obj_t *card_tally;
    lv_obj_t *badge_tally;
    lv_obj_t *lbl_tally_badge;

    lv_obj_t *card_theme;
    lv_obj_t *badge_theme;
    lv_obj_t *lbl_theme_badge;

    lv_obj_t *card_prof;
    lv_obj_t *badge_prof;
    lv_obj_t *lbl_prof_badge;

#if ZVP_FEAT_WIFI5G
    lv_obj_t *card_wifi;
    lv_obj_t *badge_wifi;
    lv_obj_t *lbl_wifi_badge;
    lv_obj_t *lbl_wifi_desc;
#endif

#if ZVP_FEAT_WIFI_SHELL
    lv_obj_t *card_wshell;
    lv_obj_t *badge_wshell;
    lv_obj_t *lbl_wshell_badge;
    lv_obj_t *lbl_wshell_desc;
#endif

    lv_obj_t *btn_recovery;
    lv_obj_t *lbl_rec_title;
    lv_obj_t *lbl_rec_status;
    lv_obj_t *lbl_gate;
    lv_obj_t *lbl_owner;

    /* Profiles subpage */
    lv_obj_t *prof_btn_back;
    lv_obj_t *prof_rows[ZVP_PROFILE_SLOT_COUNT];
    lv_obj_t *prof_names[ZVP_PROFILE_SLOT_COUNT];
    lv_obj_t *prof_descs[ZVP_PROFILE_SLOT_COUNT];
    lv_obj_t *prof_btn_apply[ZVP_PROFILE_SLOT_COUNT];
    lv_obj_t *prof_btn_save[ZVP_PROFILE_SLOT_COUNT];
    lv_obj_t *prof_btn_auto;
    lv_obj_t *prof_lbl_auto;
} zvp_sys_ui_ctx_t;

static zvp_sys_ui_ctx_t s_sys;

static void trigger_auto_flip_toggle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    zvp_input_set_auto_flip(&rt->input, !rt->input.auto_flip);
    zvp_runtime_save_prefs();
    zvp_logf("ui auto_flip(%s) -> %d", src ? src : "?", rt->input.auto_flip ? 1 : 0);
    zvp_ui_refresh(&rt->ui);
}

#if ZVP_FEAT_WIFI5G
static void trigger_wifi5g_toggle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    bool next = !rt->wifi.enabled;
    zvp_wifi5g_set_armed(&rt->wifi, next);
    zvp_runtime_save_prefs();
    zvp_logf("ui wifi5g(%s) -> next=%d armed=%d state=%d",
             src ? src : "?", next ? 1 : 0, rt->wifi.armed_only ? 1 : 0, (int)rt->wifi.state);
    zvp_ui_refresh(&rt->ui);
}
#endif

static void trigger_temp_toggle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    rt->temp_display_enabled = !rt->temp_display_enabled;
    zvp_runtime_save_prefs();
    zvp_logf("ui temp_overlay(%s) -> %d", src ? src : "?", rt->temp_display_enabled ? 1 : 0);
    zvp_ui_refresh(&rt->ui);
    zvp_ui_sync_overlay(&rt->ui);
}

static void trigger_tally_toggle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    rt->rec_tally_enabled = !rt->rec_tally_enabled;
    if (!rt->rec_tally_enabled) {
        rt->rec_tally_active = false;
    }
    zvp_runtime_save_prefs();
    zvp_logf("ui rec_tally(%s) -> %d", src ? src : "?", rt->rec_tally_enabled ? 1 : 0);
    zvp_ui_refresh(&rt->ui);
    zvp_ui_sync_overlay(&rt->ui);
}

static void trigger_theme_cycle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    rt->ui_theme_id = (uint8_t)((rt->ui_theme_id + 1u) % ZVP_UI_THEME_COUNT);
    zvp_ui_theme_set(rt->ui_theme_id);
    zvp_runtime_save_prefs();
    zvp_logf("ui theme(%s) -> %u", src ? src : "?", (unsigned)rt->ui_theme_id);
    zvp_ui_theme_apply_live(&rt->ui);
}

static void set_prof_subpage(zvp_ui_t *ui, bool open)
{
    s_sys.prof_open = open;
    zvp_ui_set_hidden_if_changed(s_sys.main_view, open);
    zvp_ui_set_hidden_if_changed(s_sys.prof_view, !open);
    zvp_ui_shell_set_submode(ui, open);
    if (open) {
        zvp_ui_refresh(ui);
        if (s_sys.prof_btn_apply[0]) {
            zvp_ui_set_focus_obj(ui, s_sys.prof_btn_apply[0]);
        }
    } else {
        zvp_ui_refresh(ui);
        if (s_sys.card_prof) {
            zvp_ui_set_focus_obj(ui, s_sys.card_prof);
        }
    }
}

#if ZVP_FEAT_WIFI_SHELL
static void trigger_wshell_toggle(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
    bool next = !rt->wifi_shell.enabled;
    int rc = zvp_wifi_shell_set_enabled(&rt->wifi_shell, next);
    if (next && rc == 0) {
        static const char k_auto[] = "1\n";
        (void)zvp_hal_atomic_write_file("/log", ZVP_WS_UI_AUTO_FLAG, k_auto, sizeof(k_auto) - 1u);
    } else if (!next) {
        (void)zvp_hal_remove_file(ZVP_WS_UI_AUTO_FLAG);
    }
    zvp_logf("ui wifi_shell(%s) -> next=%d rc=%d state=%u",
             src ? src : "?", next ? 1 : 0, rc, (unsigned)rt->wifi_shell.state);
    zvp_ui_refresh(&rt->ui);
}

static void on_wshell_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_wshell);
        trigger_wshell_toggle(rt, "touch");
    }
}
#endif

static void trigger_recovery(zvp_runtime_t *rt, const char *src)
{
    if (!rt) return;
#if ZVP_FEAT_WIFI5G
    zvp_wifi5g_ctx_t *wifi_ptr = &rt->wifi;
#else
    zvp_wifi5g_ctx_t *wifi_ptr = NULL;
#endif
    zvp_recovery_phase_t ph = zvp_recovery_trigger(&rt->rec, wifi_ptr, zvp_monotonic_ms());
    zvp_logf("ui recovery(%s) -> phase=%d", src ? src : "?", (int)ph);
    zvp_ui_refresh(&rt->ui);
}

static void on_flip_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_flip);
        trigger_auto_flip_toggle(rt, "touch");
    }
}

#if ZVP_FEAT_WIFI5G
static void on_wifi_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_wifi);
        trigger_wifi5g_toggle(rt, "touch");
    }
}
#endif

static void on_temp_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_temp);
        trigger_temp_toggle(rt, "touch");
    }
}

static void on_tally_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_tally);
        trigger_tally_toggle(rt, "touch");
    }
}

static void on_theme_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.card_theme);
        trigger_theme_cycle(rt, "touch");
    }
}

static void on_prof_open_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        s_sys.prof_quick_mode = false;
        set_prof_subpage(&rt->ui, true);
    }
}

static void close_prof_quick(zvp_ui_t *ui, zvp_runtime_t *rt)
{
    s_sys.prof_quick_mode = false;
    set_prof_subpage(ui, false);
    if (rt) {
        rt->input.menu_visible = false;
    }
    zvp_ui_set_visible(ui, false);
}

void zvp_ui_toggle_profiles_quick(zvp_ui_t *ui, zvp_runtime_t *rt)
{
    if (!ui || !rt) return;
    if (rt->input.menu_visible && ui->active_page == ZVP_PAGE_SYSTEM && s_sys.prof_open) {
        close_prof_quick(ui, rt);
        return;
    }
    rt->input.menu_visible = true;
    zvp_ui_set_visible(ui, true);
    zvp_ui_switch_page(ui, ZVP_PAGE_SYSTEM);
    s_sys.prof_quick_mode = true;
    set_prof_subpage(ui, true);
    uint8_t act = (rt->profiles.active_slot < ZVP_PROFILE_SLOT_COUNT) ? rt->profiles.active_slot : 0u;
    if (s_sys.prof_btn_apply[act]) {
        zvp_ui_set_focus_obj(ui, s_sys.prof_btn_apply[act]);
    }
}

static void on_prof_back_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        if (s_sys.prof_quick_mode) {
            close_prof_quick(&rt->ui, rt);
        } else {
            set_prof_subpage(&rt->ui, false);
        }
    }
}

static void on_prof_apply_clicked(lv_event_t *e)
{
    uint8_t idx = (uint8_t)(uintptr_t)lv_event_get_user_data(e);
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.prof_btn_apply[idx]);
        (void)zvp_runtime_apply_profile(idx, "touch");
        if (s_sys.prof_quick_mode) {
            close_prof_quick(&rt->ui, rt);
        }
    }
}

static void on_prof_save_clicked(lv_event_t *e)
{
    uint8_t idx = (uint8_t)(uintptr_t)lv_event_get_user_data(e);
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.prof_btn_save[idx]);
        (void)zvp_runtime_capture_profile(idx, "touch");
    }
}

static void trigger_prof_auto_cycle(zvp_runtime_t *rt)
{
    if (!rt) return;
    uint8_t cur = rt->profiles.auto_restore_slot;
    uint8_t nxt = (cur == ZVP_PROFILE_AUTO_NONE) ? 0u
                : (cur + 1u < ZVP_PROFILE_SLOT_COUNT) ? (uint8_t)(cur + 1u)
                                                      : ZVP_PROFILE_AUTO_NONE;
    (void)zvp_runtime_set_auto_restore_profile(nxt);
}

static void on_prof_auto_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.prof_btn_auto);
        trigger_prof_auto_cycle(rt);
    }
}

static void on_recovery_clicked(lv_event_t *e)
{
    (void)e;
    zvp_runtime_t *rt = zvp_runtime_get();
    if (rt) {
        zvp_ui_set_focus_obj(&rt->ui, s_sys.btn_recovery);
        trigger_recovery(rt, "touch");
    }
}

static void build_profiles_subpage(lv_obj_t *root)
{
    s_sys.prof_view = lv_obj_create(root);
    lv_obj_remove_style_all(s_sys.prof_view);
    lv_obj_set_pos(s_sys.prof_view, 0, 0);
    lv_obj_set_size(s_sys.prof_view, ZVP_SCREEN_WIDTH, 428);
    lv_obj_clear_flag(s_sys.prof_view, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_add_flag(s_sys.prof_view, LV_OBJ_FLAG_HIDDEN);

    lv_obj_t *hdr_right = NULL;
    (void)zvp_ui_make_m1_subhead(s_sys.prof_view,
                                 ZVP_TR("场景预设", "Scene Profiles", "Cấu hình nhanh", "プリセット", "โปรไฟล์", "Profil", "場景預設"),
                                 on_prof_back_clicked, NULL,
                                 &s_sys.prof_btn_back, &hdr_right);
    if (hdr_right) {
        zvp_ui_set_label_if_changed(hdr_right, ZVP_OWNER_TAG);
    }

    for (uint32_t i = 0u; i < ZVP_PROFILE_SLOT_COUNT; ++i) {
        lv_obj_t *row = lv_obj_create(s_sys.prof_view);
        lv_obj_set_pos(row, 16, 66 + (int32_t)i * 60);
        lv_obj_set_size(row, 608, 54);
        zvp_ui_style_m1_card(row, false);
        lv_obj_clear_flag(row, LV_OBJ_FLAG_CLICKABLE);
        s_sys.prof_rows[i] = row;

        s_sys.prof_names[i] = zvp_ui_make_label(row, "", &zvp_font_zh20, ZVP_COLOR_WHITE);
        lv_obj_set_pos(s_sys.prof_names[i], 14, 5);
        lv_obj_set_width(s_sys.prof_names[i], 370);
        lv_label_set_long_mode(s_sys.prof_names[i], LV_LABEL_LONG_CLIP);

        s_sys.prof_descs[i] = zvp_ui_make_label(row, "", &zvp_font_zh18, ZVP_COLOR_TEXT_SUB);
        lv_obj_set_pos(s_sys.prof_descs[i], 14, 29);
        lv_obj_set_width(s_sys.prof_descs[i], 370);
        lv_label_set_long_mode(s_sys.prof_descs[i], LV_LABEL_LONG_CLIP);

        lv_obj_t *ba = lv_button_create(row);
        lv_obj_set_pos(ba, 404, 8);
        lv_obj_set_size(ba, 102, 38);
        zvp_ui_style_m1_mini_btn(ba, ZVP_UI_TONE_AMBER);
        lv_obj_add_event_cb(ba, on_prof_apply_clicked, LV_EVENT_CLICKED, (void *)(uintptr_t)i);
        lv_obj_t *la = zvp_ui_make_label(ba, ZVP_TR("应用", "Apply", "Dùng", "適用", "ใช้", "Pakai", "套用"),
                                         &zvp_font_zh18, ZVP_COLOR_WHITE);
        lv_obj_center(la);
        s_sys.prof_btn_apply[i] = ba;

        lv_obj_t *bs = lv_button_create(row);
        lv_obj_set_pos(bs, 514, 8);
        lv_obj_set_size(bs, 82, 38);
        zvp_ui_style_m1_mini_btn(bs, ZVP_UI_TONE_NEUTRAL);
        lv_obj_add_event_cb(bs, on_prof_save_clicked, LV_EVENT_CLICKED, (void *)(uintptr_t)i);
        lv_obj_t *ls = zvp_ui_make_label(bs, ZVP_TR("保存", "Save", "Lưu", "保存", "บันทึก", "Simpan", "儲存"),
                                         &zvp_font_zh18, ZVP_COLOR_WHITE);
        lv_obj_center(ls);
        s_sys.prof_btn_save[i] = bs;
    }

    s_sys.prof_btn_auto = lv_button_create(s_sys.prof_view);
    lv_obj_set_pos(s_sys.prof_btn_auto, 16, 312);
    lv_obj_set_size(s_sys.prof_btn_auto, 608, 48);
    zvp_ui_style_m1_card(s_sys.prof_btn_auto, false);
    lv_obj_add_event_cb(s_sys.prof_btn_auto, on_prof_auto_clicked, LV_EVENT_CLICKED, NULL);
    s_sys.prof_lbl_auto = zvp_ui_make_label(s_sys.prof_btn_auto, "", &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_center(s_sys.prof_lbl_auto);
}

static void system_build(zvp_ui_t *ui, lv_obj_t *page)
{
    (void)ui;
    memset(&s_sys, 0, sizeof(s_sys));

    s_sys.main_view = lv_obj_create(page);
    lv_obj_remove_style_all(s_sys.main_view);
    lv_obj_set_pos(s_sys.main_view, 0, 0);
    lv_obj_set_size(s_sys.main_view, ZVP_SCREEN_WIDTH, 372);
    lv_obj_clear_flag(s_sys.main_view, LV_OBJ_FLAG_SCROLLABLE);

    lv_obj_t *root = s_sys.main_view;

    /* Row 1: Auto Flip | Wi-Fi 5GHz */
    const int32_t flip_w = ZVP_FEAT_WIFI5G ? 299 : 608;
    s_sys.card_flip = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_flip, 16, 6);
    lv_obj_set_size(s_sys.card_flip, flip_w, 76);
    zvp_ui_style_m1_card(s_sys.card_flip, false);
    lv_obj_add_event_cb(s_sys.card_flip, on_flip_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_fl = zvp_ui_make_label(s_sys.card_flip,
                                        ZVP_TR("屏幕翻转自适应", "Auto Flip 180°", "Tự xoay 180°", "180°反転自動追従", "กลับจอ 180°", "Putar 180°", "螢幕翻轉自適應"),
                                        &zvp_font_zh20, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_fl, 14, 8);
    s_sys.badge_flip = zvp_ui_make_m1_badge(s_sys.card_flip, &s_sys.lbl_flip_badge);
    lv_obj_set_pos(s_sys.badge_flip, flip_w - 72, 10);

    s_sys.lbl_flip_desc = zvp_ui_make_label(s_sys.card_flip, "", &zvp_font_zh18, ZVP_COLOR_TEXT_SUB);
    lv_obj_set_pos(s_sys.lbl_flip_desc, 14, 44);
    lv_obj_set_width(s_sys.lbl_flip_desc, flip_w - 28);
    lv_label_set_long_mode(s_sys.lbl_flip_desc, LV_LABEL_LONG_CLIP);

#if ZVP_FEAT_WIFI5G
    s_sys.card_wifi = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_wifi, 325, 6);
    lv_obj_set_size(s_sys.card_wifi, 299, 76);
    zvp_ui_style_m1_card(s_sys.card_wifi, false);
    lv_obj_add_event_cb(s_sys.card_wifi, on_wifi_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_wf = zvp_ui_make_label(s_sys.card_wifi,
                                        ZVP_TR("5GHz Wi-Fi", "5GHz Wi-Fi", "Wi-Fi 5GHz", "5GHz Wi-Fi", "5GHz Wi-Fi", "5GHz Wi-Fi", "5GHz Wi-Fi"),
                                        &zvp_font_zh20, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_wf, 14, 8);
    s_sys.badge_wifi = zvp_ui_make_m1_badge(s_sys.card_wifi, &s_sys.lbl_wifi_badge);
    lv_obj_set_pos(s_sys.badge_wifi, 210, 10);

    s_sys.lbl_wifi_desc = zvp_ui_make_label(s_sys.card_wifi, "", &zvp_font_zh18, ZVP_COLOR_TEXT_SUB);
    lv_obj_set_pos(s_sys.lbl_wifi_desc, 14, 44);
    lv_obj_set_width(s_sys.lbl_wifi_desc, 271);
    lv_label_set_long_mode(s_sys.lbl_wifi_desc, LV_LABEL_LONG_CLIP);
#endif

    /* Row 2: Temp Overlay | REC Tally Frame */
    s_sys.card_temp = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_temp, 16, 88);
    lv_obj_set_size(s_sys.card_temp, 299, 40);
    zvp_ui_style_m1_card(s_sys.card_temp, false);
    lv_obj_add_event_cb(s_sys.card_temp, on_temp_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_tp = zvp_ui_make_label(s_sys.card_temp,
                                        ZVP_TR("温度浮窗", "Temp Overlay", "Nhiệt độ", "温度表示", "อุณหภูมิ", "Suhu", "溫度浮窗"),
                                        &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_tp, 14, 10);
    s_sys.badge_temp = zvp_ui_make_m1_badge(s_sys.card_temp, &s_sys.lbl_temp_badge);
    lv_obj_set_pos(s_sys.badge_temp, 224, 9);

    s_sys.card_tally = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_tally, 325, 88);
    lv_obj_set_size(s_sys.card_tally, 299, 40);
    zvp_ui_style_m1_card(s_sys.card_tally, false);
    lv_obj_add_event_cb(s_sys.card_tally, on_tally_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_tl = zvp_ui_make_label(s_sys.card_tally,
                                        ZVP_TR("录像红框", "REC Tally", "Viền đỏ REC", "REC赤枠", "กรอบ REC", "Bingkai REC", "錄影紅框"),
                                        &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_tl, 14, 10);
    s_sys.badge_tally = zvp_ui_make_m1_badge(s_sys.card_tally, &s_sys.lbl_tally_badge);
    lv_obj_set_pos(s_sys.badge_tally, 224, 9);

    /* Row 3: Theme | Profiles */
    s_sys.card_theme = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_theme, 16, 134);
    lv_obj_set_size(s_sys.card_theme, 299, 40);
    zvp_ui_style_m1_card(s_sys.card_theme, false);
    lv_obj_add_event_cb(s_sys.card_theme, on_theme_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_th = zvp_ui_make_label(s_sys.card_theme,
                                        ZVP_TR("界面主题", "Theme", "Màu menu", "テーマ", "ธีม", "Tema", "介面主題"),
                                        &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_th, 14, 10);
    s_sys.badge_theme = zvp_ui_make_m1_badge(s_sys.card_theme, &s_sys.lbl_theme_badge);
    lv_obj_set_pos(s_sys.badge_theme, 190, 9);

    s_sys.card_prof = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_prof, 325, 134);
    lv_obj_set_size(s_sys.card_prof, 299, 40);
    zvp_ui_style_m1_card(s_sys.card_prof, false);
    lv_obj_add_event_cb(s_sys.card_prof, on_prof_open_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t *lt_pr = zvp_ui_make_label(s_sys.card_prof,
                                        ZVP_TR("场景预设 >", "Profiles >", "Cấu hình >", "プリセット >", "โปรไฟล์ >", "Profil >", "場景預設 >"),
                                        &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lt_pr, 14, 10);
    s_sys.badge_prof = zvp_ui_make_m1_badge(s_sys.card_prof, &s_sys.lbl_prof_badge);
    lv_obj_set_pos(s_sys.badge_prof, 190, 9);

#if ZVP_FEAT_WIFI_SHELL
    s_sys.card_wshell = lv_button_create(root);
    lv_obj_set_pos(s_sys.card_wshell, 16, 180);
    lv_obj_set_size(s_sys.card_wshell, 608, 36);
    zvp_ui_style_m1_card(s_sys.card_wshell, false);
    lv_obj_add_event_cb(s_sys.card_wshell, on_wshell_clicked, LV_EVENT_CLICKED, NULL);
    s_sys.lbl_wshell_desc = zvp_ui_make_label(s_sys.card_wshell, "", &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(s_sys.lbl_wshell_desc, 14, 8);
    lv_obj_set_width(s_sys.lbl_wshell_desc, 490);
    lv_label_set_long_mode(s_sys.lbl_wshell_desc, LV_LABEL_LONG_CLIP);
    s_sys.badge_wshell = zvp_ui_make_m1_badge(s_sys.card_wshell, &s_sys.lbl_wshell_badge);
    lv_obj_set_pos(s_sys.badge_wshell, 520, 7);
#endif

    /* Row 4: Safe Reset */
    s_sys.btn_recovery = lv_button_create(root);
    lv_obj_set_pos(s_sys.btn_recovery, 16, ZVP_FEAT_WIFI_SHELL ? 220 : 180);
    lv_obj_set_size(s_sys.btn_recovery, 608, ZVP_FEAT_WIFI_SHELL ? 56 : 64);
    zvp_ui_style_m1_card(s_sys.btn_recovery, false);
    lv_obj_add_event_cb(s_sys.btn_recovery, on_recovery_clicked, LV_EVENT_CLICKED, NULL);

    s_sys.lbl_rec_title = zvp_ui_make_label(s_sys.btn_recovery,
                                            ZVP_TR("安全复位 (恢复全部默认)", "Safe Reset (Defaults)", "Đặt lại mặc định", "安全リセット", "รีเซ็ตปลอดภัย", "Reset Aman", "安全復位 (恢復預設)"),
                                            &zvp_font_zh20, ZVP_COLOR_WHITE);
    lv_obj_set_pos(s_sys.lbl_rec_title, 16, 8);

    s_sys.lbl_rec_status = zvp_ui_make_label(s_sys.btn_recovery, "", &zvp_font_zh18, ZVP_COLOR_TEXT_SUB);
    lv_obj_set_pos(s_sys.lbl_rec_status, 16, 34);
    lv_obj_set_width(s_sys.lbl_rec_status, 576);
    lv_label_set_long_mode(s_sys.lbl_rec_status, LV_LABEL_LONG_CLIP);

    /* Row 5: Owner Badge & Gate Info Card */
    lv_obj_t *info_card = zvp_ui_make_panel(root, 16, ZVP_FEAT_WIFI_SHELL ? 282 : 250,
                                            608, ZVP_FEAT_WIFI_SHELL ? 84 : 114, LV_OPA_COVER);
    lv_obj_set_style_bg_color(info_card, ZVP_COLOR_M1_CARD, 0);
    lv_obj_clear_flag(info_card, LV_OBJ_FLAG_CLICKABLE);

    s_sys.lbl_gate = zvp_ui_make_label(info_card,
                                       ZVP_TR("卡控门禁: 已激活 · B:/ZVP_OFF 可禁用插件",
                                              "SD Gate: Active · B:/ZVP_OFF disables plugin",
                                              "Thẻ bật · Tạo B:/ZVP_OFF để tắt plugin",
                                              "SDゲート: 有効 · B:/ZVP_OFF で無効化",
                                              "SD Gate: ทำงาน · B:/ZVP_OFF ปิดชั่วคราว",
                                              "SD Gate: Aktif · B:/ZVP_OFF matikan plugin",
                                              "卡控門禁: 已啟用 · B:/ZVP_OFF 可禁用"),
                                       &zvp_font_zh18, ZVP_COLOR_TEXT_SUB);
    lv_obj_set_pos(s_sys.lbl_gate, 16, 10);

    char owner_buf[64];
    snprintf(owner_buf, sizeof(owner_buf), "%s%s",
             ZVP_TR("机主: ", "Owner: ", "Chủ máy: ", "所有者: ", "เจ้าของ: ", "Pemilik: ", "機主: "),
             ZVP_OWNER_TAG);
    s_sys.lbl_owner = zvp_ui_make_label(info_card, owner_buf, &zvp_font_zh20, zvp_ui_accent_color());
    lv_obj_set_pos(s_sys.lbl_owner, 16, ZVP_FEAT_WIFI_SHELL ? 32 : 42);

    lv_obj_t *lbl_oss = zvp_ui_make_label(info_card,
                                          ZVP_TR("ZVE10-Plugin · 自定义开源版 (GPLv3)",
                                                 "ZVE10-Plugin · Custom Edition (GPLv3)",
                                                 "ZVE10-Plugin · Custom Edition (GPLv3)",
                                                 "ZVE10-Plugin · Custom Edition (GPLv3)",
                                                 "ZVE10-Plugin · Custom Edition (GPLv3)",
                                                 "ZVE10-Plugin · Custom Edition (GPLv3)",
                                                 "ZVE10-Plugin · 自訂開源版 (GPLv3)"),
                                          &zvp_font_zh18, ZVP_COLOR_WHITE);
    lv_obj_set_pos(lbl_oss, 16, ZVP_FEAT_WIFI_SHELL ? 56 : 78);

    build_profiles_subpage(page);
}

static void refresh_profiles_subpage(const zvp_runtime_t *rt)
{
    for (uint32_t i = 0u; i < ZVP_PROFILE_SLOT_COUNT; ++i) {
        const zvp_scene_profile_t *p = &rt->profiles.slots[i];
        bool is_act = (rt->profiles.active_slot == i);
        zvp_ui_set_m1_card_active(s_sys.prof_rows[i], is_act);
        zvp_ui_set_label_if_changed(s_sys.prof_names[i], p->name);

        char dbuf[80];
        snprintf(dbuf, sizeof(dbuf), "LUT:%u · ASP:%s · RL:%u · V:%u%s%s",
#if ZVP_FEAT_LUT
                 (unsigned)zvp_profile_lut_slot(p->lut_sel, rt->lut.bundle_digest),
#else
                 (unsigned)p->lut_sel,
#endif
                 p->aspect_enabled ? "ON" : "OFF",
                 (unsigned)p->rec_lock_mode,
                 (unsigned)p->hires_mode,
                 p->skip_sq_enabled ? " · NoSQ" : "",
                 p->wifi_share_enabled ? " · WiFi" : "");
        zvp_ui_set_label_if_changed(s_sys.prof_descs[i], dbuf);
    }

    char abuf[80];
    if (rt->profiles.auto_restore_slot < ZVP_PROFILE_SLOT_COUNT) {
        snprintf(abuf, sizeof(abuf), "%s%u (%s)",
                 ZVP_TR("开机自动启用: 预设 ", "Boot Auto-Apply: Slot ", "Tự bật khi mở máy: ", "起動時自動: ", "เปิดอัตโนมัติ: ", "Oto saat Boot: ", "開機自動套用: "),
                 (unsigned)(rt->profiles.auto_restore_slot + 1u),
                 rt->profiles.slots[rt->profiles.auto_restore_slot].name);
    } else {
        snprintf(abuf, sizeof(abuf), "%s",
                 ZVP_TR("开机自动启用: 关闭", "Boot Auto-Apply: OFF", "Tự bật khi mở máy: Tắt", "起動時自動: 切", "เปิดอัตโนมัติ: ปิด", "Oto saat Boot: OFF", "開機自動套用: 關閉"));
    }
    zvp_ui_set_label_if_changed(s_sys.prof_lbl_auto, abuf);
    zvp_ui_set_m1_card_active(s_sys.prof_btn_auto, rt->profiles.auto_restore_slot < ZVP_PROFILE_SLOT_COUNT);
}

static void system_refresh(zvp_ui_t *ui, const zvp_runtime_t *rt)
{
    (void)ui;
    if (!rt || !s_sys.card_flip) return;

    zvp_ui_set_m1_card_active(s_sys.card_flip, rt->input.auto_flip);
    zvp_ui_set_m1_badge(s_sys.badge_flip, s_sys.lbl_flip_badge,
                        rt->input.auto_flip ? ZVP_TR("开", "ON", "Bật", "入", "เปิด", "ON", "開")
                                            : ZVP_TR("关", "OFF", "Tắt", "切", "ปิด", "OFF", "關"),
                        rt->input.auto_flip ? ZVP_UI_TONE_GREEN : ZVP_UI_TONE_NEUTRAL);
    zvp_ui_set_label_if_changed(s_sys.lbl_flip_desc,
                                rt->input.auto_flip
                                    ? (rt->input.hw_flipped
                                           ? ZVP_TR("自动 · 180°", "Auto · 180°", "Tự động · 180°", "自動 · 180°", "Auto · 180°", "Oto · 180°", "自動 · 180°")
                                           : ZVP_TR("自动 · 正向", "Auto · Normal", "Tự động · Thường", "自動 · 正立", "Auto · ปกติ", "Oto · Normal", "自動 · 正向"))
                                    : ZVP_TR("锁定正向", "Locked Normal", "Giữ nguyên", "正立固定", "ล็อกปกติ", "Normal", "鎖定正向"));

    zvp_ui_set_m1_card_active(s_sys.card_temp, rt->temp_display_enabled);
    zvp_ui_set_m1_badge(s_sys.badge_temp, s_sys.lbl_temp_badge,
                        rt->temp_display_enabled ? ZVP_TR("开", "ON", "Bật", "入", "เปิด", "ON", "開")
                                                 : ZVP_TR("关", "OFF", "Tắt", "切", "ปิด", "OFF", "關"),
                        rt->temp_display_enabled ? ZVP_UI_TONE_GREEN : ZVP_UI_TONE_NEUTRAL);

    zvp_ui_set_m1_card_active(s_sys.card_tally, rt->rec_tally_enabled);
    zvp_ui_set_m1_badge(s_sys.badge_tally, s_sys.lbl_tally_badge,
                        rt->rec_tally_enabled ? ZVP_TR("开", "ON", "Bật", "入", "เปิด", "ON", "開")
                                              : ZVP_TR("关", "OFF", "Tắt", "切", "ปิด", "OFF", "關"),
                        rt->rec_tally_enabled ? ZVP_UI_TONE_RED : ZVP_UI_TONE_NEUTRAL);

    zvp_ui_set_m1_badge(s_sys.badge_theme, s_sys.lbl_theme_badge,
                        zvp_ui_theme_name(rt->ui_theme_id), ZVP_UI_TONE_AMBER);

    if (rt->profiles.active_slot < ZVP_PROFILE_SLOT_COUNT) {
        char pbuf[16];
        snprintf(pbuf, sizeof(pbuf), "#%u", (unsigned)(rt->profiles.active_slot + 1u));
        zvp_ui_set_m1_badge(s_sys.badge_prof, s_sys.lbl_prof_badge, pbuf, ZVP_UI_TONE_GREEN);
    } else {
        zvp_ui_set_m1_badge(s_sys.badge_prof, s_sys.lbl_prof_badge, "4", ZVP_UI_TONE_NEUTRAL);
    }

    if (s_sys.lbl_owner) {
        zvp_ui_set_text_color_if_changed(s_sys.lbl_owner, zvp_ui_accent_color());
    }

#if ZVP_FEAT_WIFI5G
    bool wifi_on = rt->wifi.enabled;
    bool wifi_active = wifi_on && (rt->wifi.state == ZVP_PATCH_ACTIVE);
    bool wifi_ready = wifi_on && rt->wifi.armed_only;
    zvp_ui_set_m1_card_active(s_sys.card_wifi, wifi_on);
    zvp_ui_set_m1_badge(s_sys.badge_wifi, s_sys.lbl_wifi_badge,
                        wifi_active ? ZVP_TR("激活", "On", "Bật", "有効", "ทำงาน", "Aktif", "啟用")
                                    : (wifi_ready ? ZVP_TR("就绪", "Ready", "Chờ", "待機", "พร้อม", "Siap", "就緒")
                                                  : (wifi_on ? ZVP_TR("等待", "Wait", "Chờ", "待機", "รอ", "Tunggu", "等待")
                                                             : ZVP_TR("关", "OFF", "Tắt", "切", "ปิด", "OFF", "關"))),
                        wifi_active ? ZVP_UI_TONE_GREEN
                                    : (wifi_on ? ZVP_UI_TONE_AMBER : ZVP_UI_TONE_NEUTRAL));
    zvp_ui_set_label_if_changed(s_sys.lbl_wifi_desc,
                                wifi_active ? ZVP_TR("5GHz 已激活", "CN 5GHz Active", "Đã bật 5GHz", "5GHz 有効", "5GHz ทำงาน", "5GHz Aktif", "5GHz 已啟用")
                                            : (wifi_ready ? ZVP_TR("按需启用", "On-demand", "Bật khi dùng", "必要時起動", "เมื่อใช้ Wi-Fi", "Saat dipakai", "按需啟用")
                                                          : ZVP_TR("待机 (2.4G)", "Standby (2.4G)", "Chờ (2.4G)", "待機 (2.4G)", "รอ (2.4G)", "Siaga (2.4G)", "待機 (2.4G)")));
#endif

#if ZVP_FEAT_WIFI_SHELL
    if (s_sys.card_wshell) {
        char ws_buf[96];
        zvp_wifi_shell_format_status(&rt->wifi_shell, ws_buf, sizeof(ws_buf));
        zvp_ui_tone_t ws_tone = ZVP_UI_TONE_NEUTRAL;
        if (rt->wifi_shell.enabled) {
            ws_tone = (rt->wifi_shell.state == ZVP_WS_STATE_LISTENING)
                          ? ZVP_UI_TONE_GREEN
                          : ((rt->wifi_shell.state == ZVP_WS_STATE_ERROR) ? ZVP_UI_TONE_RED : ZVP_UI_TONE_AMBER);
        }
        zvp_ui_set_m1_card_active(s_sys.card_wshell, rt->wifi_shell.enabled);
        zvp_ui_set_m1_badge(s_sys.badge_wshell, s_sys.lbl_wshell_badge,
                            rt->wifi_shell.enabled ? ZVP_TR("开", "ON", "Bật", "入", "เปิด", "ON", "開")
                                                   : ZVP_TR("关", "OFF", "Tắt", "切", "ปิด", "OFF", "關"),
                            ws_tone);
        zvp_ui_set_label_if_changed(s_sys.lbl_wshell_desc, ws_buf);
    }
#endif

    if (rt->rec.phase == ZVP_REC_ARMED) {
        lv_obj_set_style_bg_color(s_sys.btn_recovery, ZVP_COLOR_TONE_RED_BG, 0);
        lv_obj_set_style_border_color(s_sys.btn_recovery, ZVP_COLOR_DANGER_RED, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_title, ZVP_COLOR_DANGER_RED, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_status, ZVP_COLOR_WHITE, 0);
        zvp_ui_set_label_if_changed(s_sys.lbl_rec_status,
                                    ZVP_TR("再次点击 / 按 OK 立即重置！",
                                           "Tap / OK again to RESET!",
                                           "Nhấn OK lần nữa để đặt lại!",
                                           "もう一度 OK でリセット！",
                                           "แตะอีกครั้งเพื่อรีเซ็ต!", "Ketuk lagi untuk RESET!", "再次點選 / 按 OK 立即重置！"));
    } else if (rt->rec.phase == ZVP_REC_DONE) {
        lv_obj_set_style_bg_color(s_sys.btn_recovery, ZVP_COLOR_TONE_GREEN_BG, 0);
        lv_obj_set_style_border_color(s_sys.btn_recovery, ZVP_COLOR_EDIT_GREEN, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_title, ZVP_COLOR_EDIT_GREEN, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_status, ZVP_COLOR_WHITE, 0);
        zvp_ui_set_label_if_changed(s_sys.lbl_rec_status,
                                    ZVP_TR("已复位，请重启相机",
                                           "Reset done. Reboot camera.",
                                           "Đã đặt lại. Hãy khởi động lại.",
                                           "初期化完了。再起動してください",
                                           "เสร็จแล้ว กรุณารีสตาร์ท", "Reset selesai. Reboot.", "已復位，請重啟相機"));
    } else {
        lv_obj_set_style_bg_color(s_sys.btn_recovery, ZVP_COLOR_M1_CARD, 0);
        lv_obj_set_style_border_color(s_sys.btn_recovery, ZVP_COLOR_M1_BORDER, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_title, ZVP_COLOR_WHITE, 0);
        lv_obj_set_style_text_color(s_sys.lbl_rec_status, ZVP_COLOR_TEXT_SUB, 0);
        zvp_ui_set_label_if_changed(s_sys.lbl_rec_status,
                                    ZVP_TR("待命 (连续确认两次，保留 SD 卡文件)",
                                           "Ready (Tap twice; keeps SD card files)",
                                           "Chờ (Chạm 2 lần, giữ file trên thẻ)",
                                           "待機 (2回タップ、SD保持)",
                                           "พร้อม (แตะ 2 ครั้ง)", "Siap (Ketuk 2x)", "待命 (確認兩次，保留 SD 檔)"));
    }

    refresh_profiles_subpage(rt);
}

static lv_obj_t *system_initial_focus(void)
{
    return s_sys.prof_open ? s_sys.prof_btn_apply[0] : s_sys.card_flip;
}

static bool profiles_on_key(zvp_ui_t *ui, zvp_runtime_t *rt, uint32_t act_mask)
{
    lv_obj_t *cur = ui->focused_obj;
    if (cur == s_sys.prof_btn_back) {
        if (act_mask & (ZVP_ACT_NAV_ENTER | ZVP_ACT_NAV_LEFT)) {
            if (s_sys.prof_quick_mode) close_prof_quick(ui, rt);
            else set_prof_subpage(ui, false);
        } else if (act_mask & (ZVP_ACT_NAV_DOWN | ZVP_ACT_DIAL_NEXT | ZVP_ACT_NAV_RIGHT)) {
            zvp_ui_set_focus_obj(ui, s_sys.prof_btn_apply[0]);
        }
        return true;
    }
    for (uint32_t i = 0u; i < ZVP_PROFILE_SLOT_COUNT; ++i) {
        if (cur == s_sys.prof_btn_apply[i]) {
            if (act_mask & ZVP_ACT_NAV_ENTER) {
                (void)zvp_runtime_apply_profile((uint8_t)i, "key");
                if (s_sys.prof_quick_mode) close_prof_quick(ui, rt);
            }
            else if (act_mask & (ZVP_ACT_NAV_RIGHT | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.prof_btn_save[i]);
            else if (act_mask & ZVP_ACT_NAV_LEFT) {
                if (s_sys.prof_quick_mode) close_prof_quick(ui, rt);
                else set_prof_subpage(ui, false);
            }
            else if (act_mask & ZVP_ACT_DIAL_PREV) zvp_ui_set_focus_obj(ui, (i == 0u) ? s_sys.prof_btn_back : s_sys.prof_btn_save[i - 1u]);
            else if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, (i == 0u) ? s_sys.prof_btn_back : s_sys.prof_btn_apply[i - 1u]);
            else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, (i + 1u < ZVP_PROFILE_SLOT_COUNT) ? s_sys.prof_btn_apply[i + 1u] : s_sys.prof_btn_auto);
            return true;
        }
        if (cur == s_sys.prof_btn_save[i]) {
            if (act_mask & ZVP_ACT_NAV_ENTER) (void)zvp_runtime_capture_profile((uint8_t)i, "key");
            else if (act_mask & (ZVP_ACT_NAV_LEFT | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.prof_btn_apply[i]);
            else if (act_mask & ZVP_ACT_DIAL_NEXT) zvp_ui_set_focus_obj(ui, (i + 1u < ZVP_PROFILE_SLOT_COUNT) ? s_sys.prof_btn_apply[i + 1u] : s_sys.prof_btn_auto);
            else if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, (i == 0u) ? s_sys.prof_btn_back : s_sys.prof_btn_save[i - 1u]);
            else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, (i + 1u < ZVP_PROFILE_SLOT_COUNT) ? s_sys.prof_btn_save[i + 1u] : s_sys.prof_btn_auto);
            return true;
        }
    }
    if (cur == s_sys.prof_btn_auto) {
        if (act_mask & ZVP_ACT_NAV_ENTER) trigger_prof_auto_cycle(rt);
        else if (act_mask & (ZVP_ACT_NAV_UP | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.prof_btn_apply[ZVP_PROFILE_SLOT_COUNT - 1u]);
        else if (act_mask & ZVP_ACT_NAV_LEFT) set_prof_subpage(ui, false);
        return true;
    }
    return false;
}

static bool system_on_key(zvp_ui_t *ui, zvp_runtime_t *rt, uint32_t act_mask)
{
    if (s_sys.prof_open) {
        return profiles_on_key(ui, rt, act_mask);
    }

    lv_obj_t *cur = ui->focused_obj;

    if (cur == s_sys.card_flip) {
        if (act_mask & (ZVP_ACT_NAV_UP | ZVP_ACT_DIAL_PREV)) zvp_ui_shell_focus_active_tab(ui);
#if ZVP_FEAT_WIFI5G
        else if (act_mask & (ZVP_ACT_NAV_RIGHT | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.card_wifi);
#else
        else if (act_mask & ZVP_ACT_DIAL_NEXT) zvp_ui_set_focus_obj(ui, s_sys.card_temp);
#endif
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.card_temp);
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_auto_flip_toggle(rt, "key");
        return true;
    }
#if ZVP_FEAT_WIFI5G
    if (cur == s_sys.card_wifi) {
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_shell_focus_active_tab(ui);
        else if (act_mask & (ZVP_ACT_NAV_LEFT | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_flip);
        else if (act_mask & ZVP_ACT_DIAL_NEXT) zvp_ui_set_focus_obj(ui, s_sys.card_temp);
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.card_tally);
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_wifi5g_toggle(rt, "key");
        return true;
    }
#endif
    if (cur == s_sys.card_temp) {
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, s_sys.card_flip);
#if ZVP_FEAT_WIFI5G
        else if (act_mask & ZVP_ACT_DIAL_PREV) zvp_ui_set_focus_obj(ui, s_sys.card_wifi);
#else
        else if (act_mask & ZVP_ACT_DIAL_PREV) zvp_ui_set_focus_obj(ui, s_sys.card_flip);
#endif
        else if (act_mask & (ZVP_ACT_NAV_RIGHT | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.card_tally);
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.card_theme);
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_temp_toggle(rt, "key");
        return true;
    }
    if (cur == s_sys.card_tally) {
#if ZVP_FEAT_WIFI5G
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, s_sys.card_wifi);
#else
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, s_sys.card_flip);
#endif
        else if (act_mask & (ZVP_ACT_NAV_LEFT | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_temp);
        else if (act_mask & ZVP_ACT_DIAL_NEXT) zvp_ui_set_focus_obj(ui, s_sys.card_theme);
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.card_prof);
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_tally_toggle(rt, "key");
        return true;
    }
    if (cur == s_sys.card_theme) {
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, s_sys.card_temp);
        else if (act_mask & ZVP_ACT_DIAL_PREV) zvp_ui_set_focus_obj(ui, s_sys.card_tally);
        else if (act_mask & (ZVP_ACT_NAV_RIGHT | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.card_prof);
#if ZVP_FEAT_WIFI_SHELL
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.card_wshell);
#else
        else if (act_mask & ZVP_ACT_NAV_DOWN) zvp_ui_set_focus_obj(ui, s_sys.btn_recovery);
#endif
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_theme_cycle(rt, "key");
        return true;
    }
    if (cur == s_sys.card_prof) {
        if (act_mask & ZVP_ACT_NAV_UP) zvp_ui_set_focus_obj(ui, s_sys.card_tally);
        else if (act_mask & (ZVP_ACT_NAV_LEFT | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_theme);
#if ZVP_FEAT_WIFI_SHELL
        else if (act_mask & (ZVP_ACT_NAV_DOWN | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.card_wshell);
#else
        else if (act_mask & (ZVP_ACT_NAV_DOWN | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.btn_recovery);
#endif
        else if (act_mask & ZVP_ACT_NAV_ENTER) set_prof_subpage(ui, true);
        return true;
    }
#if ZVP_FEAT_WIFI_SHELL
    if (cur == s_sys.card_wshell) {
        if (act_mask & (ZVP_ACT_NAV_UP | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_theme);
        else if (act_mask & (ZVP_ACT_NAV_DOWN | ZVP_ACT_DIAL_NEXT)) zvp_ui_set_focus_obj(ui, s_sys.btn_recovery);
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_wshell_toggle(rt, "key");
        return true;
    }
#endif
    if (cur == s_sys.btn_recovery) {
#if ZVP_FEAT_WIFI_SHELL
        if (act_mask & (ZVP_ACT_NAV_UP | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_wshell);
#else
        if (act_mask & (ZVP_ACT_NAV_UP | ZVP_ACT_DIAL_PREV)) zvp_ui_set_focus_obj(ui, s_sys.card_prof);
#endif
        else if (act_mask & ZVP_ACT_NAV_ENTER) trigger_recovery(rt, "key");
        return true;
    }
    return false;
}

static void system_on_leave(zvp_ui_t *ui, zvp_runtime_t *rt)
{
    (void)rt;
    if (s_sys.prof_open) {
        set_prof_subpage(ui, false);
    }
}

static void system_reset_state(void)
{
    s_sys.prof_open = false;
    if (s_sys.main_view) lv_obj_clear_flag(s_sys.main_view, LV_OBJ_FLAG_HIDDEN);
    if (s_sys.prof_view) lv_obj_add_flag(s_sys.prof_view, LV_OBJ_FLAG_HIDDEN);
}

const zvp_ui_page_ops_t g_zvp_ui_page_system = {
    .build             = system_build,
    .build_layers      = NULL,
    .refresh           = system_refresh,
    .sync_overlay      = NULL,
    .get_initial_focus = system_initial_focus,
    .on_key            = system_on_key,
    .handle_modal_key  = NULL,
    .on_leave          = system_on_leave,
    .reset_state       = system_reset_state,
};
