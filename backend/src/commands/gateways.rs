use crate::commands::{spawn_fetches, Trigger};
use crate::store::config::{Gateway, GatewayKind};
use crate::store::secrets;
use crate::AppState;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

#[derive(Debug, Deserialize)]
pub struct SaveGatewayInput {
    pub id: Option<String>,
    pub name: String,
    pub base_url: String,
    pub kind: GatewayKind,
    pub enabled: bool,
    pub notes: String,
    pub api_key: Option<String>,
    pub remove_key: bool,
    pub tag_ids: Vec<i64>,
}

#[derive(Debug, Serialize)]
pub struct SaveGatewayResult {
    pub id: String,
    pub created: bool,
}

#[tauri::command]
pub fn save_gateway(
    app: AppHandle,
    state: State<'_, AppState>,
    input: SaveGatewayInput,
) -> Result<SaveGatewayResult, String> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err("Name is required".into());
    }
    let base = crate::net::validate_base(&input.base_url)?;

    let mut cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    let (id, created, existing_secret_id) = match &input.id {
        Some(existing_id) => {
            let sid = cfg
                .gateway(existing_id)
                .and_then(|g| g.secret_id.clone());
            (existing_id.clone(), false, sid)
        }
        None => (uuid::Uuid::new_v4().to_string(), true, None),
    };

    // API key handling — strictly through OS keyring, never in config.json.
    let mut secret_id = existing_secret_id;
    let key_trimmed = input.api_key.as_deref().map(str::trim).unwrap_or("");
    if !key_trimmed.is_empty() {
        let sid = secret_id.unwrap_or_else(|| format!("modelfolio/{id}"));
        secrets::store(&sid, key_trimmed)?;
        secret_id = Some(sid);
    } else if input.remove_key {
        if let Some(sid) = &secret_id {
            secrets::delete(sid)?;
        }
        secret_id = None;
    }

    let gw_to_fetch: Option<Gateway>;
    if created {
        let gw = Gateway {
            id: id.clone(),
            name: name.to_string(),
            base_url: base,
            kind: input.kind,
            secret_id,
            enabled: input.enabled,
            notes: input.notes.trim().to_string(),
        };
        for tid in &input.tag_ids {
            state.cache.set_gateway_tag(&id, *tid, true)?;
        }
        gw_to_fetch = if gw.enabled { Some(gw.clone()) } else { None };
        cfg.gateways.push(gw);
    } else {
        let Some(gw) = cfg.gateways.iter_mut().find(|g| g.id == id) else {
            return Err("Gateway not found".into());
        };
        gw.name = name.to_string();
        gw.base_url = base;
        gw.kind = input.kind;
        gw.enabled = input.enabled;
        gw.notes = input.notes.trim().to_string();
        gw.secret_id = secret_id;

        let all_tags = state.cache.tags()?;
        for t in all_tags {
            if t.builtin {
                continue;
            }
            let on = input.tag_ids.contains(&t.id);
            state.cache.set_gateway_tag(&id, t.id, on)?;
        }
        gw_to_fetch = None;
    }

    let background_toasts = cfg.settings.background_toasts;
    let toast_include_removed = cfg.settings.toast_include_removed;
    cfg.save()?;
    drop(cfg);

    if let Some(gw) = gw_to_fetch {
        spawn_fetches(
            app,
            state.http.clone(),
            state.cache.clone(),
            state.fetching.clone(),
            vec![gw],
            Trigger::Manual,
            background_toasts,
            toast_include_removed,
        );
    }

    Ok(SaveGatewayResult { id, created })
}

#[tauri::command]
pub fn delete_gateway(state: State<'_, AppState>, gateway_id: String) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    if let Some(gw) = cfg.gateway(&gateway_id) {
        if let Some(sid) = &gw.secret_id {
            let _ = secrets::delete(sid);
        }
    }
    state.cache.delete_gateway_data(&gateway_id)?;
    cfg.gateways.retain(|g| g.id != gateway_id);
    cfg.save()?;
    Ok(())
}

#[tauri::command]
pub fn toggle_gateway_enabled(
    state: State<'_, AppState>,
    gateway_id: String,
    enabled: bool,
) -> Result<(), String> {
    let mut cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    if let Some(gw) = cfg.gateways.iter_mut().find(|g| g.id == gateway_id) {
        gw.enabled = enabled;
    }
    cfg.save()?;
    Ok(())
}

#[tauri::command]
pub fn set_gateway_tag(
    state: State<'_, AppState>,
    gateway_id: String,
    tag_id: i64,
    on: bool,
) -> Result<(), String> {
    state.cache.set_gateway_tag(&gateway_id, tag_id, on)
}

#[tauri::command]
pub fn refresh_gateways(
    app: AppHandle,
    state: State<'_, AppState>,
    gateway_id: Option<String>,
) -> Result<Vec<String>, String> {
    let cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    let gateways: Vec<Gateway> = cfg
        .gateways
        .iter()
        .filter(|g| g.enabled && gateway_id.as_deref().is_none_or(|id| g.id == id))
        .cloned()
        .collect();
    if gateways.is_empty() {
        return Err(if gateway_id.is_some() {
            "That gateway is disabled".into()
        } else {
            "No enabled gateways to refresh".into()
        });
    }
    let background_toasts = cfg.settings.background_toasts;
    let toast_include_removed = cfg.settings.toast_include_removed;
    drop(cfg);

    let started = spawn_fetches(
        app,
        state.http.clone(),
        state.cache.clone(),
        state.fetching.clone(),
        gateways,
        Trigger::Manual,
        background_toasts,
        toast_include_removed,
    );
    Ok(started)
}
