use crate::commands::{build_bootstrap, BootstrapState};
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::State;

#[tauri::command]
pub fn get_bootstrap_state(state: State<'_, AppState>) -> Result<BootstrapState, String> {
    build_bootstrap(&state)
}

#[tauri::command]
pub fn set_model_favorite(
    state: State<'_, AppState>,
    model_pk: i64,
    on: bool,
) -> Result<(), String> {
    state.cache.set_favorite(model_pk, on)
}

#[tauri::command]
pub fn set_model_hidden(
    state: State<'_, AppState>,
    model_pk: i64,
    on: bool,
) -> Result<(), String> {
    state.cache.set_hidden(model_pk, on)
}

#[tauri::command]
pub fn set_model_tag(
    state: State<'_, AppState>,
    model_pk: i64,
    tag_id: i64,
    on: bool,
) -> Result<(), String> {
    state.cache.set_model_tag(model_pk, tag_id, on)
}

#[tauri::command]
pub fn set_model_annotation(
    state: State<'_, AppState>,
    model_pk: i64,
    alias: Option<String>,
    note: Option<String>,
) -> Result<(), String> {
    state
        .cache
        .set_model_annotation(model_pk, alias.as_deref(), note.as_deref())
}

#[derive(Debug, Clone, Serialize)]
pub struct PingResultDto {
    pub ok: bool,
    pub latency_ms: Option<i64>,
    pub http_status: Option<u16>,
    pub error: Option<String>,
    pub checked_at: i64,
}

#[tauri::command]
pub async fn ping_model(
    state: State<'_, AppState>,
    model_pk: i64,
) -> Result<PingResultDto, String> {
    let model = state
        .cache
        .get_model(model_pk)?
        .ok_or_else(|| "Model not found".to_string())?;
    let gw = {
        let cfg = state.config.lock().unwrap_or_else(|p| p.into_inner());
        cfg.gateway(&model.gateway_id)
            .cloned()
            .ok_or_else(|| "Gateway not found".to_string())?
    };

    let url = crate::net::chat_endpoint(gw.kind, &gw.base_url)?;
    let key: Option<zeroize::Zeroizing<String>> = match &gw.secret_id {
        Some(sid) => {
            let sid = sid.clone();
            tokio::task::spawn_blocking(move || crate::store::secrets::load(&sid))
                .await
                .map_err(|e| format!("key store task failed: {e}"))??
        }
        None => None,
    };

    let body = match gw.kind {
        crate::store::config::GatewayKind::OpenaiCompat => serde_json::json!({
            "model": model.model_id,
            "messages": [{ "role": "user", "content": "hi" }],
            "max_tokens": 1,
            "stream": false
        }),
        crate::store::config::GatewayKind::Ollama => serde_json::json!({
            "model": model.model_id,
            "messages": [{ "role": "user", "content": "hi" }],
            "stream": false,
            "options": { "num_predict": 1 }
        }),
    };

    let mut rb = state
        .http
        .post(&url)
        .timeout(std::time::Duration::from_secs(15))
        .header(reqwest::header::ACCEPT, "application/json")
        .header(reqwest::header::USER_AGENT, "modelfolio/0.3")
        .json(&body);

    if gw.kind == crate::store::config::GatewayKind::OpenaiCompat {
        if let Some(k) = &key {
            rb = rb.bearer_auth(k.as_str());
        }
    }

    let started = std::time::Instant::now();
    let resp_res = rb.send().await;
    let elapsed_ms = started.elapsed().as_millis() as i64;
    let now = crate::commands::now_ts();

    let result = match resp_res {
        Ok(resp) => {
            let status = resp.status();
            if status.is_success() {
                PingResultDto {
                    ok: true,
                    latency_ms: Some(elapsed_ms),
                    http_status: Some(status.as_u16()),
                    error: None,
                    checked_at: now,
                }
            } else {
                let hint = match status.as_u16() {
                    401 | 403 => "Auth rejected — check API key",
                    404 => "Model or chat endpoint not found",
                    429 => "Rate limited",
                    _ => "Request failed",
                };
                PingResultDto {
                    ok: false,
                    latency_ms: Some(elapsed_ms),
                    http_status: Some(status.as_u16()),
                    error: Some(format!("HTTP {} — {hint}", status.as_u16())),
                    checked_at: now,
                }
            }
        }
        Err(err) => PingResultDto {
            ok: false,
            latency_ms: None,
            http_status: None,
            error: Some(format!("Network error: {err}")),
            checked_at: now,
        },
    };

    let _ = state.cache.set_model_ping(
        model_pk,
        result.checked_at,
        result.latency_ms,
        result.ok,
        result.error.as_deref(),
    );

    Ok(result)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExportFormat {
    Json,
    Csv,
}

#[derive(Debug, Deserialize)]
pub struct ExportModelItem {
    pub gateway: String,
    pub model_id: String,
    pub owned_by: Option<String>,
    pub first_seen: i64,
    pub last_seen: i64,
    pub tags: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct ExportResult {
    pub path: String,
    pub count: usize,
}

#[tauri::command]
pub fn export_models(
    items: Vec<ExportModelItem>,
    format: ExportFormat,
    dest_path: Option<String>,
) -> Result<ExportResult, String> {
    if items.is_empty() {
        return Err("Nothing to export".into());
    }
    let _ = crate::paths::ensure_dirs();
    let ts = chrono::Local::now().format("%Y%m%d-%H%M%S");
    let (default_name, body) = match format {
        ExportFormat::Json => {
            let values: Vec<serde_json::Value> = items
                .iter()
                .map(|r| {
                    serde_json::json!({
                        "gateway": r.gateway,
                        "model_id": r.model_id,
                        "owned_by": r.owned_by,
                        "first_seen": r.first_seen,
                        "last_seen": r.last_seen,
                        "tags": r.tags,
                    })
                })
                .collect();
            (
                format!("models-{ts}.json"),
                serde_json::to_string_pretty(&values).map_err(|e| e.to_string())?,
            )
        }
        ExportFormat::Csv => {
            let mut out = String::from("gateway,model_id,owned_by,first_seen,last_seen,tags\n");
            for r in &items {
                out.push_str(&csv_line(&[
                    &r.gateway,
                    &r.model_id,
                    r.owned_by.as_deref().unwrap_or(""),
                    &r.first_seen.to_string(),
                    &r.last_seen.to_string(),
                    &r.tags.join(";"),
                ]));
            }
            (format!("models-{ts}.csv"), out)
        }
    };

    let path = match dest_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => crate::paths::exports_dir().join(default_name),
    };
    std::fs::write(&path, body).map_err(|e| format!("Export failed: {e}"))?;
    Ok(ExportResult { path: path.display().to_string(), count: items.len() })
}

fn csv_line(fields: &[&str]) -> String {
    let quoted: Vec<String> = fields
        .iter()
        .map(|f| format!("\"{}\"", f.replace('"', "\"\"")))
        .collect();
    quoted.join(",") + "\n"
}
