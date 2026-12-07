# Gateways & Providers

Modelfolio connects to cloud and local AI gateways through a small, strict adapter layer in `backend/src/providers/` backed by URL validation in `backend/src/net.rs`.

---

## 1. Supported Gateway Kinds

### OpenAI-Compatible (`openai_compat`)
Works with any gateway exposing the standard OpenAI `/v1/models` list endpoint and `/v1/chat/completions` endpoint, including:
- **OpenRouter** (`https://openrouter.ai/api`)
- **Groq** (`https://api.groq.com/openai/v1`)
- **Together AI** (`https://api.together.xyz/v1`)
- **Fireworks AI** (`https://api.fireworks.ai/inference/v1`)
- **OpenAI** (`https://api.openai.com/v1`)
- **LiteLLM, vLLM, LM Studio, and self-hosted proxies** (`https://...` or `http://localhost:<port>/v1`)

**Endpoint Resolution:**
- Trailing slashes are stripped from the saved base URL.
- If the base URL already ends with `/v1`, Modelfolio appends `/models` (and `/chat/completions` for Quick Ping).
- Otherwise, Modelfolio appends `/v1/models` (and `/v1/chat/completions` for Quick Ping).
- Authentication sends `Authorization: Bearer <key>` when an OS keyring secret is configured for the gateway.

### Ollama (`ollama`)
Works with local or HTTPS-proxied Ollama instances (e.g., `http://localhost:11434`).

**Endpoint Resolution:**
- Catalog fetch: `<base_url>/api/tags`
- Quick Ping: `<base_url>/api/chat`
- No bearer token is sent for Ollama gateways.

---

## 2. Parsed Model Metadata

Each provider adapter maps raw JSON responses into a unified `ModelItem` (`backend/src/providers/mod.rs`):

| Field | OpenAI-Compatible | Ollama | Notes |
| --- | --- | --- | --- |
| `id` | `id` | `name` / `model` | Unique model identifier within the gateway |
| `owner` | `owned_by` | `details.family` | Provider or model family |
| `api_created` | `created` | `modified_at` | Unix timestamp when reported |
| `context_length` | `context_length` / `top_provider.context_length` / `context_window` | — | Token context window |
| `pricing_prompt` | `pricing.prompt` | — | Normalized to USD per 1M input tokens |
| `pricing_completion` | `pricing.completion` | — | Normalized to USD per 1M output tokens |
| `param_size` | — | `details.parameter_size` | e.g., `8B`, `70B` |
| `quantization` | — | `details.quantization_level` | e.g., `Q4_K_M` |
| `disk_size` | — | `size` | Local model size in bytes |

All metadata fields are persisted into `cache.sqlite` so sorting, filtering, Gateway Matrix comparisons, and inspection work offline.

---

## 3. Quick Model Ping

From the **Model Detail Drawer**, clicking **Ping** invokes `commands::catalog::ping_model`:

1. Resolves the gateway's chat endpoint via `net::chat_endpoint`.
2. Loads the gateway's API key (if any) into a `Zeroizing<String>` buffer from the OS keyring.
3. Sends a minimal 1-token chat request and records elapsed latency (`ms`), success/failure boolean, timestamp, and any sanitized error message (e.g., HTTP status hints for `401`/`403`, `404`, `429`) back into `cache.sqlite`.

---

## 4. Adding a New Provider Adapter

To add a new `GatewayKind` in Rust:

1. Add the variant to `GatewayKind` in `backend/src/store/config.rs` (keeping `#[serde(rename_all = "snake_case")]` compatibility).
2. Add endpoint resolution in `net::endpoint` and `net::chat_endpoint` (`backend/src/net.rs`) with unit tests.
3. Implement a parser module under `backend/src/providers/<provider>.rs` returning `Result<Vec<ModelItem>, String>` and wire it into `providers::fetch`.
4. Update `commands::catalog::ping_model` to build the minimal ping payload for the new kind.
5. Update the frontend TypeScript union in `frontend/app/types/catalog.ts`, `GatewayModal.tsx`, and snippet generators in `frontend/app/lib/snippets.ts`.
