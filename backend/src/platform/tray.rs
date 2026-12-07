//! System tray integration and close-to-tray window handling.

use crate::commands::{spawn_fetches, Trigger};
use crate::AppState;
use std::sync::Arc;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Manager};

pub fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

pub fn setup(app: &App) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "tray_open", "Open Modelfolio", true, None::<&str>)?;
    let sync_item =
        MenuItem::with_id(app, "tray_sync", "Sync all gateways", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "tray_quit", "Quit", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&open_item, &sync_item, &sep, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("modelfolio-tray")
        .menu(&menu)
        .tooltip("Modelfolio")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "tray_open" => show_main_window(app),
            "tray_sync" => {
                if let Some(state) = app.try_state::<AppState>() {
                    let (gateways, bg_toasts, include_removed) = {
                        let cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
                        (
                            cfg.gateways.iter().filter(|g| g.enabled).cloned().collect::<Vec<_>>(),
                            cfg.settings.background_toasts,
                            cfg.settings.toast_include_removed,
                        )
                    };
                    if !gateways.is_empty() {
                        spawn_fetches(
                            app.clone(),
                            state.http.clone(),
                            state.cache.clone(),
                            Arc::clone(&state.fetching),
                            gateways,
                            Trigger::Manual,
                            bg_toasts,
                            include_removed,
                        );
                    }
                }
            }
            "tray_quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let _ = builder.build(app)?;
    Ok(())
}
