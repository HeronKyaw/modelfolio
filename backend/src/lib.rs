pub mod commands;
pub mod diff;
pub mod net;
pub mod paths;
pub mod platform;
pub mod providers;
pub mod search;
pub mod store;
pub mod watch;

use crate::commands::{now_ts, spawn_fetches, Trigger};
use crate::store::cache::Cache;
use crate::store::config::Config;
use std::collections::HashSet;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::Manager;

pub struct BackgroundState {
    pub last_bg_fetch: Option<i64>,
    pub next_bg_fetch: i64,
}

pub struct AppState {
    pub config: Arc<Mutex<Config>>,
    pub cache: Cache,
    pub http: reqwest::Client,
    pub fetching: Arc<Mutex<HashSet<String>>>,
    pub bg: Arc<Mutex<BackgroundState>>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = paths::ensure_dirs();
    let config = Arc::new(Mutex::new(Config::load_or_default()));
    let cache = Cache::open(&paths::cache_path()).expect("open SQLite cache");
    let http = reqwest::Client::builder()
        .user_agent("modelfolio/0.2")
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(30))
        .build()
        .expect("build reqwest client");
    let fetching = Arc::new(Mutex::new(HashSet::new()));
    // Initial background check 90s after launch, then on the configured interval.
    let bg = Arc::new(Mutex::new(BackgroundState {
        last_bg_fetch: None,
        next_bg_fetch: now_ts() + 90,
    }));

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_single_instance::init(|app_handle, _args, _cwd| {
            if let Some(win) = app_handle.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .manage(AppState {
            config: Arc::clone(&config),
            cache: cache.clone(),
            http: http.clone(),
            fetching: Arc::clone(&fetching),
            bg: Arc::clone(&bg),
        })
        .setup(move |app| {
            crate::platform::tray::setup(app)?;
            let app_handle = app.handle().clone();
            let config_bg = Arc::clone(&config);
            let cache_bg = cache.clone();
            let http_bg = http.clone();
            let fetching_bg = Arc::clone(&fetching);
            let bg_state = Arc::clone(&bg);

            tauri::async_runtime::spawn(async move {
                let mut ticker = tokio::time::interval(Duration::from_secs(15));
                loop {
                    ticker.tick().await;
                    let now = now_ts();
                    let due = {
                        let st = bg_state.lock().unwrap_or_else(|p| p.into_inner());
                        now >= st.next_bg_fetch
                    };
                    if !due {
                        continue;
                    }
                    let (gateways, interval_min, bg_toasts, include_removed) = {
                        let cfg = config_bg.lock().unwrap_or_else(|p| p.into_inner());
                        let gws: Vec<_> = cfg
                            .gateways
                            .iter()
                            .filter(|g| g.enabled)
                            .cloned()
                            .collect();
                        (
                            gws,
                            cfg.settings.background_interval_min.max(15),
                            cfg.settings.background_toasts,
                            cfg.settings.toast_include_removed,
                        )
                    };
                    let busy = !fetching_bg
                        .lock()
                        .unwrap_or_else(|p| p.into_inner())
                        .is_empty();
                    {
                        let mut st = bg_state.lock().unwrap_or_else(|p| p.into_inner());
                        st.next_bg_fetch = now + (interval_min as i64 * 60);
                        if !busy && !gateways.is_empty() {
                            st.last_bg_fetch = Some(now);
                        }
                    }
                    if !busy && !gateways.is_empty() {
                        spawn_fetches(
                            app_handle.clone(),
                            http_bg.clone(),
                            cache_bg.clone(),
                            Arc::clone(&fetching_bg),
                            gateways,
                            Trigger::Background,
                            bg_toasts,
                            include_removed,
                        );
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let minimize = window
                    .app_handle()
                    .try_state::<AppState>()
                    .map(|st| {
                        st.config
                            .lock()
                            .unwrap_or_else(|p| p.into_inner())
                            .settings
                            .minimize_to_tray
                    })
                    .unwrap_or(false);
                if minimize {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::catalog::get_bootstrap_state,
            commands::catalog::set_model_favorite,
            commands::catalog::set_model_hidden,
            commands::catalog::set_model_tag,
            commands::catalog::set_model_annotation,
            commands::catalog::ping_model,
            commands::catalog::export_models,
            commands::gateways::save_gateway,
            commands::gateways::delete_gateway,
            commands::gateways::toggle_gateway_enabled,
            commands::gateways::set_gateway_tag,
            commands::gateways::refresh_gateways,
            commands::tags::create_tag,
            commands::tags::rename_tag,
            commands::tags::delete_tag,
            commands::watch::create_watch_rule,
            commands::watch::delete_watch_rule,
            commands::watch::toggle_watch_rule,
            commands::changelog::get_changelog,
            commands::changelog::ack_all_changelog,
            commands::changelog::ack_changelog_entries,
            commands::settings::update_settings,
            commands::settings::open_data_dir,
            commands::settings::export_backup,
            commands::settings::import_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Modelfolio Tauri application");
}
