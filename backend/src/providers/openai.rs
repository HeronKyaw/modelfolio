//! OpenAI-compatible `/v1/models` (OpenRouter, Groq, Together, LiteLLM, Fireworks, …).

use super::ModelItem;
use serde::Deserialize;

#[derive(Deserialize)]
struct OpenAiModels {
    #[serde(default)]
    data: Vec<OpenAiModel>,
}

#[derive(Deserialize)]
struct OpenAiPricing {
    #[serde(default)]
    prompt: Option<serde_json::Value>,
    #[serde(default)]
    completion: Option<serde_json::Value>,
    #[serde(default)]
    input: Option<serde_json::Value>,
    #[serde(default)]
    output: Option<serde_json::Value>,
}

#[derive(Deserialize)]
struct OpenAiTopProvider {
    #[serde(default)]
    context_length: Option<i64>,
}

#[derive(Deserialize)]
struct OpenAiModel {
    id: String,
    #[serde(default)]
    owned_by: Option<String>,
    #[serde(default)]
    created: Option<i64>,
    #[serde(default)]
    context_length: Option<i64>,
    #[serde(default)]
    context_window: Option<i64>,
    #[serde(default)]
    max_context_length: Option<i64>,
    #[serde(default)]
    top_provider: Option<OpenAiTopProvider>,
    #[serde(default)]
    pricing: Option<OpenAiPricing>,
}

/// Parse a provider price value (string or float).
/// OpenRouter reports USD per single token (e.g. "0.000003" = $3 / 1M tokens).
/// Values <= 0 are treated as free (0.0); tiny per-token values (< 0.01) are scaled to USD/1M.
fn parse_price_per_million(val: Option<&serde_json::Value>) -> Option<f64> {
    let raw: f64 = match val? {
        serde_json::Value::Number(n) => n.as_f64()?,
        serde_json::Value::String(s) => s.trim().parse::<f64>().ok()?,
        _ => return None,
    };
    if !raw.is_finite() || raw < 0.0 {
        return None;
    }
    if raw == 0.0 {
        return Some(0.0);
    }
    // Per-token rates are well below $0.01/token; scale to per-1M tokens.
    let per_m = if raw < 0.01 { raw * 1_000_000.0 } else { raw };
    Some((per_m * 10_000.0).round() / 10_000.0)
}

pub fn parse(text: &str) -> Result<Vec<ModelItem>, String> {
    let parsed: OpenAiModels =
        serde_json::from_str(text).map_err(|e| format!("unexpected response format: {e}"))?;
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for m in parsed.data {
        if m.id.is_empty() || !seen.insert(m.id.clone()) {
            continue;
        }
        let context_length = m
            .context_length
            .or(m.context_window)
            .or(m.max_context_length)
            .or_else(|| m.top_provider.as_ref().and_then(|tp| tp.context_length))
            .filter(|&v| v > 0);
        let pricing_prompt = m.pricing.as_ref().and_then(|p| {
            parse_price_per_million(p.prompt.as_ref())
                .or_else(|| parse_price_per_million(p.input.as_ref()))
        });
        let pricing_completion = m.pricing.as_ref().and_then(|p| {
            parse_price_per_million(p.completion.as_ref())
                .or_else(|| parse_price_per_million(p.output.as_ref()))
        });
        out.push(ModelItem {
            id: m.id,
            owner: m.owned_by,
            api_created: m.created,
            context_length,
            pricing_prompt,
            pricing_completion,
            ..Default::default()
        });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_openrouter_rich_metadata() {
        let json = r#"{
            "data": [
                {
                    "id": "anthropic/claude-3.5-sonnet",
                    "owned_by": "anthropic",
                    "context_length": 200000,
                    "pricing": { "prompt": "0.000003", "completion": "0.000015" }
                },
                {
                    "id": "meta-llama/llama-3.3-70b:free",
                    "context_window": 131072,
                    "pricing": { "prompt": "0", "completion": "0" }
                }
            ]
        }"#;
        let items = parse(json).unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].context_length, Some(200_000));
        assert_eq!(items[0].pricing_prompt, Some(3.0));
        assert_eq!(items[0].pricing_completion, Some(15.0));
        assert_eq!(items[1].context_length, Some(131_072));
        assert_eq!(items[1].pricing_prompt, Some(0.0));
    }
}
