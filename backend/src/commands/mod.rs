pub mod catalog;
pub mod changelog;
pub mod gateways;
pub mod settings;
pub mod tags;
pub mod watch;

use crate::providers;
use crate::store::cache::{Cache, DiffSummary, GatewayStatus};
use crate::store::config::{Gateway, GatewayKind, Settings};
use crate::store::secrets;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};
use zeroize::Zeroizing;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Trigger {
    Manual,
    Background,
}

#[derive(Debug, Clone, Serialize)]
pub struct GatewayDto {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub kind: GatewayKind,
    pub enabled: bool,
    pub notes: String,
    pub has_key: bool,
    pub tag_ids: Vec<i64>,
    pub model_count: i64,
    pub status: GatewayStatus,
}

#[derive(Debug, Clone, Serialize)]
pub struct ModelDto {
    pub pk: i64,
    pub gateway_id: String,
    pub gateway_name: String,
    pub model_id: String,
    pub owner: Option<String>,
    pub api_created: Option<i64>,
    pub first_seen: i64,
    pub last_seen: i64,
    pub removed_at: Option<i64>,
    pub context_length: Option<i64>,
    pub pricing_prompt: Option<f64>,
    pub pricing_completion: Option<f64>,
    pub param_size: Option<String>,
    pub quantization: Option<String>,
    pub disk_size: Option<i64>,
    pub alias: Option<String>,
    pub note: Option<String>,
    pub last_ping_at: Option<i64>,
    pub last_ping_ms: Option<i64>,
    pub last_ping_ok: Option<bool>,
    pub last_ping_error: Option<String>,
    pub favorite: bool,
    pub hidden: bool,
    pub tags: Vec<String>,
    pub tag_ids: Vec<i64>,
    pub gw_count: usize,
    pub shared_gateways: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TagDto {
    pub id: i64,
    pub name: String,
    pub builtin: bool,
    pub model_count: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChangeEntryDto {
    pub id: i64,
    pub gateway_id: String,
    pub gateway_name: String,
    pub model_id: String,
    pub model_pk: Option<i64>,
    pub owner: Option<String>,
    pub change: String,
    pub at: i64,
    pub ack: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct LocalPathsDto {
    pub data_dir: String,
    pub config_path: String,
    pub cache_path: String,
    pub exports_dir: String,
    pub keyring_backend: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct BootstrapState {
    pub gateways: Vec<GatewayDto>,
    pub models: Vec<ModelDto>,
    pub tags: Vec<TagDto>,
    pub watch_rules: Vec<crate::store::cache::WatchRule>,
    pub settings: Settings,
    pub unacked_count: i64,
    pub fetching_ids: Vec<String>,
    pub last_bg_fetch: Option<i64>,
    pub next_bg_fetch: i64,
    pub platform_os: String,
    pub app_version: String,
    pub paths: LocalPathsDto,
}

#[derive(Debug, Clone, Serialize)]
pub struct FetchFinishedEvent {
    pub gateway_id: String,
    pub gateway_name: String,
    pub trigger: Trigger,
    pub ok: bool,
    pub summary: Option<DiffSummary>,
    pub error: Option<String>,
}

pub fn now_ts() -> i64 {
    chrono::Utc::now().timestamp()
}

/// Fetch one gateway: validates URL, loads zeroized key from OS keyring, fetches & diffs into SQLite.
pub async fn fetch_one(
    http: &reqwest::Client,
    cache: &Cache,
    gw: &Gateway,
) -> Result<DiffSummary, String> {
    let base = crate::net::validate_base(&gw.base_url)?;
    let key: Option<Zeroizing<String>> = match &gw.secret_id {
        Some(sid) => {
            let sid = sid.clone();
            tokio::task::spawn_blocking(move || secrets::load(&sid))
                .await
                .map_err(|e| format!("key store task failed: {e}"))??
        }
        None => None,
    };
    let items = providers::fetch(gw.kind, &base, key, http).await?;
    cache.apply_fetch(&gw.id, &items, now_ts())
}

/// Spawn concurrent fetches (up to 4 at once) for the given gateways, emitting Tauri events on completion.
#[allow(clippy::too_many_arguments)]
pub fn spawn_fetches(
    app: AppHandle,
    http: reqwest::Client,
    cache: Cache,
    fetching: Arc<Mutex<HashSet<String>>>,
    gateways: Vec<Gateway>,
    trigger: Trigger,
    background_toasts: bool,
    toast_include_removed: bool,
) -> Vec<String> {
    let sem = Arc::new(tokio::sync::Semaphore::new(4));
    let mut started = Vec::new();

    for gw in gateways {
        {
            let mut set = fetching.lock().unwrap_or_else(|p| p.into_inner());
            if set.contains(&gw.id) {
                continue;
            }
            set.insert(gw.id.clone());
        }
        started.push(gw.id.clone());
        let _ = app.emit("modelfolio://fetch-started", &gw.id);

        let app_c = app.clone();
        let http_c = http.clone();
        let cache_c = cache.clone();
        let fetching_c = Arc::clone(&fetching);
        let sem_c = Arc::clone(&sem);

        tauri::async_runtime::spawn(async move {
            let _permit = sem_c.acquire().await.ok();
            let result = fetch_one(&http_c, &cache_c, &gw).await;
            {
                let mut set = fetching_c.lock().unwrap_or_else(|p| p.into_inner());
                set.remove(&gw.id);
            }

            let now = now_ts();
            match result {
                Ok(summary) => {
                    cache_c.set_gateway_ok(&gw.id, now);
                    if trigger == Trigger::Background && !summary.imported {
                        // Priority watchlist notifications
                        let watch_hits: Vec<String> = cache_c
                            .watch_rules()
                            .unwrap_or_default()
                            .into_iter()
                            .filter(|r| {
                                r.notify
                                    && r.gateway_id
                                        .as_deref()
                                        .map(|gid| gid == gw.id)
                                        .unwrap_or(true)
                            })
                            .flat_map(|rule| {
                                summary
                                    .added
                                    .iter()
                                    .chain(summary.returned.iter())
                                    .filter(move |mid| crate::watch::matches_pattern(&rule.pattern, mid))
                                    .cloned()
                                    .collect::<Vec<_>>()
                            })
                            .collect();

                        if !watch_hits.is_empty() {
                            let preview = watch_hits
                                .iter()
                                .take(3)
                                .cloned()
                                .collect::<Vec<_>>()
                                .join(", ");
                            let body = format!("Watchlist match on {}: {}", gw.name, preview);
                            use tauri_plugin_notification::NotificationExt;
                            let _ = app_c
                                .notification()
                                .builder()
                                .title("Modelfolio Watchlist")
                                .body(body)
                                .show();
                        } else if background_toasts {
                            let added_n = summary.added.len();
                            let removed_n = summary.removed.len();
                            if added_n > 0 || (removed_n > 0 && toast_include_removed) {
                                let mut parts = Vec::new();
                                if added_n > 0 {
                                    parts.push(format!("{added_n} new"));
                                }
                                if removed_n > 0 && toast_include_removed {
                                    parts.push(format!("{removed_n} removed"));
                                }
                                let body = format!("{}: {}", gw.name, parts.join(", "));
                                use tauri_plugin_notification::NotificationExt;
                                let _ = app_c
                                    .notification()
                                    .builder()
                                    .title("Modelfolio")
                                    .body(body)
                                    .show();
                            }
                        }
                    }
                    let _ = app_c.emit(
                        "modelfolio://fetch-finished",
                        FetchFinishedEvent {
                            gateway_id: gw.id.clone(),
                            gateway_name: gw.name.clone(),
                            trigger,
                            ok: true,
                            summary: Some(summary),
                            error: None,
                        },
                    );
                }
                Err(err) => {
                    cache_c.set_gateway_error(&gw.id, &err, now);
                    let _ = app_c.emit(
                        "modelfolio://fetch-finished",
                        FetchFinishedEvent {
                            gateway_id: gw.id.clone(),
                            gateway_name: gw.name.clone(),
                            trigger,
                            ok: false,
                            summary: None,
                            error: Some(err),
                        },
                    );
                }
            }
        });
    }

    started
}

pub fn build_bootstrap(state: &crate::AppState) -> Result<BootstrapState, String> {
    let config = state.config.lock().unwrap_or_else(|p| p.into_inner()).clone();
    let fetching_ids: Vec<String> = state
        .fetching
        .lock()
        .unwrap_or_else(|p| p.into_inner())
        .iter()
        .cloned()
        .collect();
    let bg = state.bg.lock().unwrap_or_else(|p| p.into_inner());
    let last_bg_fetch = bg.last_bg_fetch;
    let next_bg_fetch = bg.next_bg_fetch;
    drop(bg);

    let gw_tags = state.cache.gateway_tags()?;
    let gw_counts = state.cache.gateway_model_counts()?;
    let raw_models = state.cache.all_models()?;
    let raw_tags = state.cache.tags()?;
    let watch_rules = state.cache.watch_rules()?;
    let model_tag_links = state.cache.model_tag_links()?;
    let unacked_count = state.cache.unacked_count()?;

    let mut tags_by_pk: HashMap<i64, Vec<String>> = HashMap::new();
    let mut tag_ids_by_pk: HashMap<i64, Vec<i64>> = HashMap::new();
    for (pk, tag_id, tag_name) in model_tag_links {
        tags_by_pk.entry(pk).or_default().push(tag_name);
        tag_ids_by_pk.entry(pk).or_default().push(tag_id);
    }
    for v in tags_by_pk.values_mut() {
        v.sort();
    }

    let gw_names: HashMap<String, String> = config
        .gateways
        .iter()
        .map(|g| (g.id.clone(), g.name.clone()))
        .collect();

    let mut compare_names: HashMap<String, Vec<String>> = HashMap::new();
    for m in &raw_models {
        if m.removed_at.is_some() {
            continue;
        }
        let name = gw_names.get(&m.gateway_id).cloned().unwrap_or_default();
        compare_names.entry(m.model_id.clone()).or_default().push(name);
    }

    let gateways: Vec<GatewayDto> = config
        .gateways
        .iter()
        .map(|g| {
            let has_key = g
                .secret_id
                .as_deref()
                .map(|sid| secrets::has_key(sid).unwrap_or(false))
                .unwrap_or(false);
            GatewayDto {
                id: g.id.clone(),
                name: g.name.clone(),
                base_url: g.base_url.clone(),
                kind: g.kind,
                enabled: g.enabled,
                notes: g.notes.clone(),
                has_key,
                tag_ids: gw_tags.get(&g.id).cloned().unwrap_or_default(),
                model_count: gw_counts.get(&g.id).copied().unwrap_or(0),
                status: state.cache.gateway_status(&g.id),
            }
        })
        .collect();

    let models: Vec<ModelDto> = raw_models
        .into_iter()
        .map(|m| {
            let tags = tags_by_pk.remove(&m.pk).unwrap_or_default();
            let tag_ids = tag_ids_by_pk.remove(&m.pk).unwrap_or_default();
            let favorite = tags.iter().any(|t| t == "favorite");
            let hidden = tags.iter().any(|t| t == "ignore");
            let gateway_name = gw_names.get(&m.gateway_id).cloned().unwrap_or_default();
            let shared_gateways = compare_names
                .get(&m.model_id)
                .cloned()
                .unwrap_or_else(|| vec![gateway_name.clone()]);
            let gw_count = shared_gateways.len().max(1);
            ModelDto {
                pk: m.pk,
                gateway_id: m.gateway_id,
                gateway_name,
                model_id: m.model_id,
                owner: m.owner,
                api_created: m.api_created,
                first_seen: m.first_seen,
                last_seen: m.last_seen,
                removed_at: m.removed_at,
                context_length: m.context_length,
                pricing_prompt: m.pricing_prompt,
                pricing_completion: m.pricing_completion,
                param_size: m.param_size,
                quantization: m.quantization,
                disk_size: m.disk_size,
                alias: m.alias,
                note: m.note,
                last_ping_at: m.last_ping_at,
                last_ping_ms: m.last_ping_ms,
                last_ping_ok: m.last_ping_ok,
                last_ping_error: m.last_ping_error,
                favorite,
                hidden,
                tags,
                tag_ids,
                gw_count,
                shared_gateways,
            }
        })
        .collect();

    let tags: Vec<TagDto> = raw_tags
        .into_iter()
        .map(|t| {
            let model_count = state.cache.tag_model_count(t.id).unwrap_or(0);
            TagDto { id: t.id, name: t.name, builtin: t.builtin, model_count }
        })
        .collect();

    Ok(BootstrapState {
        gateways,
        models,
        tags,
        watch_rules,
        settings: config.settings,
        unacked_count,
        fetching_ids,
        last_bg_fetch,
        next_bg_fetch,
        platform_os: crate::platform::os_name().to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        paths: LocalPathsDto {
            data_dir: crate::paths::data_dir().display().to_string(),
            config_path: crate::paths::config_path().display().to_string(),
            cache_path: crate::paths::cache_path().display().to_string(),
            exports_dir: crate::paths::exports_dir().display().to_string(),
            keyring_backend: secrets::backend_name().to_string(),
        },
    })
}
