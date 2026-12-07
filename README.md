# Modelfolio

A local-only catalog and command center for AI gateways and models. Built with **Tauri v2**, **Rust**, and **React 19 + Tailwind CSS v4** — zero cloud, zero telemetry, OS-keyring secrets.

- **Windows** (Credential Manager), **macOS** (Keychain), and **Linux** (Secret Service) are supported.
- API keys live exclusively in the OS key store — never on disk, never in `config.json`, SQLite, backups, snippets, or IPC payloads.

## Features

- **Overview Dashboard** — Default home screen with catalog KPIs, recent sync updates, per-gateway health cards, and pinned favorites.
- **Gateways** — OpenAI-compatible (`/v1/models`: OpenRouter, Groq, Together, LiteLLM, Fireworks, self-hosted proxies) and Ollama (`/api/tags`).
- **OS Keyring Secrets** — Entered once, stored in the OS secure store. `config.json` contains only a `secret_id` reference, never the key.
- **Updates Feed & Watchlist Alerts** — Grouped timeline of **added** / **removed** / **returned** models with a sticky 7-day pulse & active gateways rail, per-batch read acknowledgement, pagination, and custom glob/keyword watch rules (`claude*`, `*:free`, `deepseek`) with priority OS notifications.
- **Gateway Matrix** — Side-by-side comparison grid showing which models are shared across multiple gateways or exclusive to one, with inline pricing and spec hints.
- **Rich Model Metadata** — Parses provider-reported context windows, input/output pricing (USD per 1M tokens), published dates, and Ollama parameter size, quantization, and disk size.
- **Per-Model Notes, Aliases & Tags** — Add private local aliases, notes, favorites, and custom tags to any model (all searchable from the catalog and `Ctrl+K`).
- **Quick Model Ping** — Test any model with a 1-token chat probe directly from the detail drawer to verify live reachability and latency (`ms`).
- **Syntax-Highlighted Code Snippets** — Copy ready-to-run `cURL`, `Python`, and `TypeScript` snippets pre-filled with the gateway base URL and model ID (using `$API_KEY` placeholders).
- **System Tray & Background Sync** — Scheduled background refreshes with optional OS notifications and opt-in minimize-to-tray on close.
- **Portable Config Backup & Catalog Export** — Export/import gateways, settings, tags, watch rules, and model notes as a portable JSON bundle (explicitly excluding API keys), or export filtered models to JSON/CSV.
- **Command Palette (`Ctrl+K` / `⌘K`)** — Fuzzy-search models, aliases, gateways, tags, and workspace actions.

## Security Model

- Zero telemetry, analytics, or update phone-home.
- HTTPS required; `http://` only for `localhost` / `127.0.0.1` / `[::1]`.
- TLS via **rustls** with system roots.
- Keys are held in `zeroize` memory buffers while in use and wiped after each request.
- URLs with embedded credentials, query strings, or fragments are rejected.

## Search Operators

`llama 70b`, `tag:coding`, `gateway:openrouter`, `is:new`, `is:favorite`, `is:removed`, `is:hidden` (plus full-text search across model IDs, aliases, notes, and owners).

## Shortcuts

| Windows / Linux | macOS | Action |
| --- | --- | --- |
| `Ctrl+K` | `⌘K` | Open Command Palette |
| `/` | `/` | Focus catalog filter |
| `Ctrl+R` | `⌘R` | Sync selected gateway (or all) |
| `Ctrl+N` | `⌘N` | Add gateway |
| `Ctrl+B` | `⌘B` | Toggle sidebar |
| `Ctrl+,` | `⌘,` | Open Settings |

## Development

**Prerequisites:** Node.js 22+, Rust 1.88+ (MSVC Build Tools on Windows).

```powershell
# Install Tauri CLI and frontend dependencies
npm install
npm --prefix frontend install

# Launch desktop app in dev mode
npm run dev

# Build desktop installers (.exe / .msi / .dmg / .AppImage)
npm run build

# Run tests and verify builds
npm run backend:test
npm run backend:clippy
npm run frontend:test
npm run frontend:build
```

## Project Layout

```text
model-gate/
├── frontend/             # React 19 + TypeScript + Tailwind CSS v4 UI
├── backend/              # Tauri v2 + Rust core (store, providers, diff, watch, net, platform, commands)
├── installer/icons/      # App icons for desktop bundling
└── .github/workflows/    # CI & release pipeline
```

## License

Distributed under the [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE) license, at your option.
