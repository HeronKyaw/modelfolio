use crate::AppState;
use tauri::State;

#[tauri::command]
pub fn create_tag(state: State<'_, AppState>, name: String) -> Result<i64, String> {
    state.cache.create_tag(&name)
}

#[tauri::command]
pub fn rename_tag(state: State<'_, AppState>, tag_id: i64, new_name: String) -> Result<(), String> {
    state.cache.rename_tag(tag_id, &new_name)
}

#[tauri::command]
pub fn delete_tag(state: State<'_, AppState>, tag_id: i64) -> Result<(), String> {
    state.cache.delete_tag(tag_id)
}
