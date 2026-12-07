use crate::commands::now_ts;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub fn create_watch_rule(
    state: State<'_, AppState>,
    pattern: String,
    gateway_id: Option<String>,
    notify: Option<bool>,
) -> Result<i64, String> {
    state.cache.create_watch_rule(
        &pattern,
        gateway_id.as_deref(),
        notify.unwrap_or(true),
        now_ts(),
    )
}

#[tauri::command]
pub fn delete_watch_rule(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    state.cache.delete_watch_rule(id)
}

#[tauri::command]
pub fn toggle_watch_rule(
    state: State<'_, AppState>,
    id: i64,
    notify: bool,
) -> Result<(), String> {
    state.cache.set_watch_rule_notify(id, notify)
}
