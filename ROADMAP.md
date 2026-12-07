# Modelfolio Roadmap

Modelfolio is a local-only catalog and command center for AI gateways and models, built with Tauri v2, Rust, and React 19.

---

## v0.1 — Initial Cross-Platform Release (Complete)

### Core Architecture & Security
- **Tauri v2 + Rust Core (`backend/`):** Strict separation from `frontend/` (no `src-tauri/`), `rustls` TLS with system roots, strict HTTPS / localhost-only URL validation, and zero telemetry or phone-home.
- **OS Keyring Secrets (`backend/src/store/secrets.rs`):** API keys stored exclusively in Windows Credential Manager, macOS Keychain, and Linux Secret Service under `"modelfolio"` with `zeroize` memory buffers.
- **Offline SQLite Cache & Atomic Config:** Local `cache.sqlite` (WAL mode) and atomic temp-file-and-rename `config.json` in the OS app data directory.

### v0.1 Feature Set
- **Overview Dashboard & Virtualized Catalog:** KPI overview, gateway health cards, pinned favorites, rich provider metadata (context window, pricing, Ollama specs), and search operators (`tag:`, `gateway:`, `is:new`, `is:favorite`, `is:removed`, `is:hidden`).
- **Updates Feed & Watchlist Alerts:** Grouped added/removed/returned timeline, 7-day pulse rail, batch acknowledgement, and glob/substring watch rules with priority OS notifications.
- **Gateway Matrix:** Side-by-side comparison of shared and exclusive models across gateways.
- **Quick Model Ping & Code Snippets:** 1-token reachability/latency probe and syntax-highlighted `cURL`, `Python`, and `TypeScript` snippets with placeholder env vars.
- **System Tray, Background Sync & Portability:** Scheduled background refreshes, minimize-to-tray option, secret-free JSON config backup/restore, and filtered JSON/CSV catalog export.
- **3-OS Release Pipeline:** Automated Windows (`.exe`, `.msi`), macOS (`.dmg`), and Linux (`.AppImage`, `.deb`) builds via GitHub Actions on `v*` tags.

---

## v0.2 — Deeper Provider & Diff Coverage

- **Native Non-OpenAI Provider Adapters:** First-class catalog support for Anthropic (`/v1/models` with `x-api-key` + version header) and Google Gemini (`generativelanguage.googleapis.com/v1beta/models`) alongside OpenAI-compatible gateways and Ollama.
- **Custom Gateway Headers:** Per-gateway optional non-secret HTTP headers (e.g., `HTTP-Referer`, `X-Title`, organization/project IDs) for proxies and enterprise gateways.
- **Metadata & Pricing Change Diffs:** Surface context-window and prompt/completion price changes directly inside the Updates Feed alongside added/removed/returned events.
- **Batch Ping & Latency History:** Ping multiple selected or favorited models in one pass and display lightweight local latency sparklines from cached probe history.
- **Changelog Auto-Extraction in CI:** Extract matching version sections from `CHANGELOG.md` directly into GitHub Release notes during tag builds.

---

## Future / Exploring

- **Local MCP Server Integration:** Optionally expose the local Modelfolio catalog (models, tags, aliases, favorites, pricing) as read-only Model Context Protocol (MCP) tools for AI coding agents.
- **Workspace Profiles & Saved Views:** Save named filter/sort presets (e.g., `Cheap Fast Coding`, `Local 8B–14B`) in the sidebar for one-click catalog switching.
- **Capability Filtering:** Structured filtering by detected or user-tagged capabilities (vision, tool calling, reasoning, JSON mode, embeddings).
