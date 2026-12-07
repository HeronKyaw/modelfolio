use crate::commands::ChangeEntryDto;
use crate::AppState;
use std::collections::HashMap;
use tauri::State;

#[tauri::command]
pub fn get_changelog(
    state: State<'_, AppState>,
    limit: Option<usize>,
    before_id: Option<i64>,
) -> Result<Vec<ChangeEntryDto>, String> {
    let entries = state.cache.changelog_page(limit.unwrap_or(200), before_id)?;
    let cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    let gw_names: HashMap<String, String> = cfg
        .gateways
        .iter()
        .map(|g| (g.id.clone(), g.name.clone()))
        .collect();
    drop(cfg);

    let models = state.cache.all_models().unwrap_or_default();
    let model_meta: HashMap<(String, String), (i64, Option<String>)> = models
        .into_iter()
        .map(|m| ((m.gateway_id, m.model_id), (m.pk, m.owner)))
        .collect();

    Ok(entries
        .into_iter()
        .map(|e| {
            let gateway_name = gw_names
                .get(&e.gateway_id)
                .cloned()
                .unwrap_or_else(|| "(deleted gateway)".into());
            let (model_pk, owner) = model_meta
                .get(&(e.gateway_id.clone(), e.model_id.clone()))
                .map(|(pk, owner)| (Some(*pk), owner.clone()))
                .unwrap_or((None, None));
            ChangeEntryDto {
                id: e.id,
                gateway_id: e.gateway_id,
                gateway_name,
                model_id: e.model_id,
                model_pk,
                owner,
                change: e.change,
                at: e.at,
                ack: e.ack,
            }
        })
        .collect())
}

#[tauri::command]
pub fn ack_all_changelog(state: State<'_, AppState>) -> Result<(), String> {
    state.cache.ack_all()
}

#[tauri::command]
pub fn ack_changelog_entries(
    state: State<'_, AppState>,
    ids: Vec<i64>,
) -> Result<(), String> {
    state.cache.ack_entries(&ids)
}
