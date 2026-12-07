use crate::commands::now_ts;
use crate::store::config::{Gateway, GatewayKind, Settings};
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use tauri::State;

#[tauri::command]
pub fn update_settings(
    state: State<'_, AppState>,
    mut settings: Settings,
) -> Result<Settings, String> {
    settings.background_interval_min = settings.background_interval_min.max(15);
    settings.new_window_days = settings.new_window_days.max(1);

    let mut cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
    let interval_changed =
        cfg.settings.background_interval_min != settings.background_interval_min;
    cfg.settings = settings.clone();
    cfg.save()?;
    drop(cfg);

    if interval_changed {
        let mut bg = state.bg.lock().unwrap_or_else(|p| p.into_inner());
        bg.next_bg_fetch = now_ts() + (settings.background_interval_min as i64 * 60);
    }

    Ok(settings)
}

#[tauri::command]
pub fn open_data_dir() -> Result<(), String> {
    let dir = crate::paths::data_dir();
    let _ = crate::paths::ensure_dirs();
    crate::platform::open_folder(&dir)
}

/// Safe, portable backup bundle.
/// SECURITY: Never includes API keys or OS keyring `secret_id` references.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupBundle {
    pub schema: String,
    pub exported_at: i64,
    pub settings: Settings,
    #[serde(default)]
    pub gateways: Vec<BackupGateway>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub watch_rules: Vec<BackupWatchRule>,
    #[serde(default)]
    pub annotations: Vec<BackupModelAnnotation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupGateway {
    pub name: String,
    pub base_url: String,
    pub kind: GatewayKind,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub tags: Vec<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupWatchRule {
    pub pattern: String,
    #[serde(default)]
    pub gateway_base_url: Option<String>,
    #[serde(default = "default_true")]
    pub notify: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupModelAnnotation {
    pub gateway_base_url: String,
    pub model_id: String,
    #[serde(default)]
    pub alias: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub favorite: bool,
    #[serde(default)]
    pub hidden: bool,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BackupExportResult {
    pub path: String,
    pub gateways: usize,
    pub watch_rules: usize,
    pub annotations: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct BackupImportResult {
    pub gateways_added: usize,
    pub tags_created: usize,
    pub watch_rules_added: usize,
    pub annotations_applied: usize,
}

#[tauri::command]
pub fn export_backup(
    state: State<'_, AppState>,
    dest_path: Option<String>,
) -> Result<BackupExportResult, String> {
    let cfg = state.config.lock().unwrap_or_else(|p| p.into_inner()).clone();
    let tags = state.cache.tags()?;
    let gw_tags_map = state.cache.gateway_tags()?;
    let models = state.cache.all_models()?;
    let model_tag_links = state.cache.model_tag_links()?;
    let watch_rules = state.cache.watch_rules()?;

    let tag_name_by_id: HashMap<i64, String> =
        tags.iter().map(|t| (t.id, t.name.clone())).collect();
    let gw_url_by_id: HashMap<String, String> = cfg
        .gateways
        .iter()
        .map(|g| (g.id.clone(), g.base_url.clone()))
        .collect();

    let mut model_tags_by_pk: HashMap<i64, Vec<String>> = HashMap::new();
    for (pk, _, name) in model_tag_links {
        model_tags_by_pk.entry(pk).or_default().push(name);
    }

    let backup_gateways: Vec<BackupGateway> = cfg
        .gateways
        .iter()
        .map(|g| {
            let gtags = gw_tags_map
                .get(&g.id)
                .map(|ids| {
                    ids.iter()
                        .filter_map(|id| tag_name_by_id.get(id).cloned())
                        .collect()
                })
                .unwrap_or_default();
            BackupGateway {
                name: g.name.clone(),
                base_url: g.base_url.clone(),
                kind: g.kind,
                enabled: g.enabled,
                notes: g.notes.clone(),
                tags: gtags,
            }
        })
        .collect();

    let custom_tags: Vec<String> = tags
        .into_iter()
        .filter(|t| !t.builtin)
        .map(|t| t.name)
        .collect();

    let backup_watch: Vec<BackupWatchRule> = watch_rules
        .into_iter()
        .map(|r| BackupWatchRule {
            pattern: r.pattern,
            gateway_base_url: r
                .gateway_id
                .as_deref()
                .and_then(|gid| gw_url_by_id.get(gid).cloned()),
            notify: r.notify,
        })
        .collect();

    let mut annotations = Vec::new();
    for m in models {
        let Some(base_url) = gw_url_by_id.get(&m.gateway_id) else {
            continue;
        };
        let all_t = model_tags_by_pk.remove(&m.pk).unwrap_or_default();
        let favorite = all_t.iter().any(|t| t == "favorite");
        let hidden = all_t.iter().any(|t| t == "ignore");
        let user_t: Vec<String> = all_t
            .into_iter()
            .filter(|t| t != "favorite" && t != "ignore")
            .collect();
        if m.alias.is_some() || m.note.is_some() || favorite || hidden || !user_t.is_empty() {
            annotations.push(BackupModelAnnotation {
                gateway_base_url: base_url.clone(),
                model_id: m.model_id,
                alias: m.alias,
                note: m.note,
                favorite,
                hidden,
                tags: user_t,
            });
        }
    }

    let bundle = BackupBundle {
        schema: "modelfolio-backup-v1".into(),
        exported_at: now_ts(),
        settings: cfg.settings,
        gateways: backup_gateways,
        tags: custom_tags,
        watch_rules: backup_watch,
        annotations,
    };

    let _ = crate::paths::ensure_dirs();
    let ts = chrono::Local::now().format("%Y%m%d-%H%M%S");
    let path = match dest_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => crate::paths::exports_dir().join(format!("modelfolio-backup-{ts}.json")),
    };
    let body = serde_json::to_string_pretty(&bundle).map_err(|e| e.to_string())?;
    std::fs::write(&path, body).map_err(|e| format!("Backup write failed: {e}"))?;

    Ok(BackupExportResult {
        path: path.display().to_string(),
        gateways: bundle.gateways.len(),
        watch_rules: bundle.watch_rules.len(),
        annotations: bundle.annotations.len(),
    })
}

#[tauri::command]
pub fn import_backup(
    state: State<'_, AppState>,
    source_path: String,
    replace: Option<bool>,
) -> Result<BackupImportResult, String> {
    let text = std::fs::read_to_string(&source_path)
        .map_err(|e| format!("Could not read backup file: {e}"))?;
    let bundle: BackupBundle =
        serde_json::from_str(&text).map_err(|e| format!("Invalid backup format: {e}"))?;
    if bundle.schema != "modelfolio-backup-v1" {
        return Err(format!("Unsupported backup schema: {}", bundle.schema));
    }

    // Validate all gateway URLs up-front before mutating state
    let mut validated_gws: Vec<(BackupGateway, String)> = Vec::new();
    for g in bundle.gateways {
        let base = crate::net::validate_base(&g.base_url)?;
        validated_gws.push((g, base));
    }

    // 1. Ensure custom tags exist
    let mut tags_created = 0usize;
    let mut tag_id_by_name: HashMap<String, i64> = state
        .cache
        .tags()?
        .into_iter()
        .map(|t| (t.name.to_lowercase(), t.id))
        .collect();
    for name in &bundle.tags {
        let key = name.trim().to_lowercase();
        if !key.is_empty() && !tag_id_by_name.contains_key(&key) {
            if let Ok(id) = state.cache.create_tag(name) {
                tag_id_by_name.insert(key, id);
                tags_created += 1;
            }
        }
    }

    // 2. Merge or replace gateways (never touching existing secret_id; new gateways have secret_id: None)
    let replace = replace.unwrap_or(false);
    let mut gateways_added = 0usize;
    let gw_id_by_url: HashMap<String, String> = {
        let mut cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
        let mut next_settings = bundle.settings.clone();
        next_settings.background_interval_min = next_settings.background_interval_min.max(15);
        next_settings.new_window_days = next_settings.new_window_days.max(1);
        cfg.settings = next_settings;

        if replace {
            cfg.gateways.clear();
        }

        let mut existing_by_url: HashMap<String, String> = cfg
            .gateways
            .iter()
            .map(|g| (g.base_url.to_lowercase(), g.id.clone()))
            .collect();

        for (bgw, base) in validated_gws {
            let key = base.to_lowercase();
            let gw_id = if let Some(id) = existing_by_url.get(&key) {
                id.clone()
            } else {
                let id = uuid::Uuid::new_v4().to_string();
                cfg.gateways.push(Gateway {
                    id: id.clone(),
                    name: bgw.name,
                    base_url: base,
                    kind: bgw.kind,
                    secret_id: None,
                    enabled: bgw.enabled,
                    notes: bgw.notes,
                });
                existing_by_url.insert(key, id.clone());
                gateways_added += 1;
                id
            };
            for tname in &bgw.tags {
                if let Some(&tid) = tag_id_by_name.get(&tname.to_lowercase()) {
                    let _ = state.cache.set_gateway_tag(&gw_id, tid, true);
                }
            }
        }
        cfg.save()?;
        existing_by_url
    };

    // 3. Watch rules
    let mut watch_rules_added = 0usize;
    let now = now_ts();
    for rule in bundle.watch_rules {
        let gid = rule
            .gateway_base_url
            .as_deref()
            .and_then(|u| gw_id_by_url.get(&u.to_lowercase()).cloned());
        if state
            .cache
            .create_watch_rule(&rule.pattern, gid.as_deref(), rule.notify, now)
            .is_ok()
        {
            watch_rules_added += 1;
        }
    }

    // 4. Apply annotations to matching cached models
    let mut annotations_applied = 0usize;
    let models = state.cache.all_models().unwrap_or_default();
    let pk_by_key: HashMap<(String, String), i64> = models
        .into_iter()
        .map(|m| ((m.gateway_id, m.model_id), m.pk))
        .collect();
    for ann in bundle.annotations {
        let Some(gid) = gw_id_by_url.get(&ann.gateway_base_url.to_lowercase()) else {
            continue;
        };
        let Some(&pk) = pk_by_key.get(&(gid.clone(), ann.model_id)) else {
            continue;
        };
        let _ = state
            .cache
            .set_model_annotation(pk, ann.alias.as_deref(), ann.note.as_deref());
        if ann.favorite {
            let _ = state.cache.set_favorite(pk, true);
        }
        if ann.hidden {
            let _ = state.cache.set_hidden(pk, true);
        }
        for tname in &ann.tags {
            if let Some(&tid) = tag_id_by_name.get(&tname.to_lowercase()) {
                let _ = state.cache.set_model_tag(pk, tid, true);
            }
        }
        annotations_applied += 1;
    }

    Ok(BackupImportResult {
        gateways_added,
        tags_created,
        watch_rules_added,
        annotations_applied,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backup_bundle_contains_no_secrets() {
        let bundle = BackupBundle {
            schema: "modelfolio-backup-v1".into(),
            exported_at: 1700000000,
            settings: Settings::default(),
            gateways: vec![BackupGateway {
                name: "OpenRouter".into(),
                base_url: "https://openrouter.ai/api".into(),
                kind: GatewayKind::OpenaiCompat,
                enabled: true,
                notes: "Primary".into(),
                tags: vec!["cloud".into()],
            }],
            tags: vec!["cloud".into()],
            watch_rules: vec![BackupWatchRule {
                pattern: "claude*".into(),
                gateway_base_url: Some("https://openrouter.ai/api".into()),
                notify: true,
            }],
            annotations: vec![],
        };
        let json = serde_json::to_string_pretty(&bundle).unwrap();
        assert!(!json.contains("secret_id"));
        assert!(!json.contains("api_key"));
        let parsed: BackupBundle = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.schema, "modelfolio-backup-v1");
        assert_eq!(parsed.gateways.len(), 1);
    }
}
