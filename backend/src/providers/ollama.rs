//! Ollama `/api/tags` (no key).

use super::ModelItem;
use serde::Deserialize;

#[derive(Deserialize)]
struct TagsResponse {
    #[serde(default)]
    models: Vec<OllamaModel>,
}

#[derive(Deserialize)]
struct OllamaDetails {
    #[serde(default)]
    parameter_size: Option<String>,
    #[serde(default)]
    quantization_level: Option<String>,
    #[serde(default)]
    family: Option<String>,
}

#[derive(Deserialize)]
struct OllamaModel {
    name: Option<String>,
    model: Option<String>,
    #[serde(default)]
    digest: Option<String>,
    #[serde(default)]
    size: Option<i64>,
    #[serde(default)]
    details: Option<OllamaDetails>,
}

pub fn parse(text: &str) -> Result<Vec<ModelItem>, String> {
    let parsed: TagsResponse =
        serde_json::from_str(text).map_err(|e| format!("unexpected response format: {e}"))?;
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for m in parsed.models {
        // Newer Ollama returns both `model` and `name` with the same value.
        let id = m
            .model
            .clone()
            .or_else(|| m.name.clone())
            .or_else(|| m.digest.clone());
        if let Some(id) = id {
            if !id.is_empty() && seen.insert(id.clone()) {
                let details = m.details.as_ref();
                out.push(ModelItem {
                    id,
                    owner: details.and_then(|d| d.family.clone()),
                    param_size: details.and_then(|d| d.parameter_size.clone()),
                    quantization: details.and_then(|d| d.quantization_level.clone()),
                    disk_size: m.size.filter(|&v| v > 0),
                    ..Default::default()
                });
            }
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ollama_details() {
        let json = r#"{
            "models": [
                {
                    "name": "llama3.2:latest",
                    "model": "llama3.2:latest",
                    "size": 2019393189,
                    "details": {
                        "family": "llama",
                        "parameter_size": "3.2B",
                        "quantization_level": "Q4_K_M"
                    }
                }
            ]
        }"#;
        let items = parse(json).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].owner.as_deref(), Some("llama"));
        assert_eq!(items[0].param_size.as_deref(), Some("3.2B"));
        assert_eq!(items[0].quantization.as_deref(), Some("Q4_K_M"));
        assert_eq!(items[0].disk_size, Some(2_019_393_189));
    }
}
