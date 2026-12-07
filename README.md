<div align="center">
  <img src="installer/icons/128x128.png" width="84" height="84" alt="Modelfolio logo" />
  <h1>Modelfolio</h1>
  <p><strong>Local-only catalog and command center for AI gateways and models.</strong></p>
  <p>
    <a href="LICENSE-MIT"><img src="https://img.shields.io/badge/License-MIT%20%7C%20Apache--2.0-blue.svg" alt="MIT or Apache-2.0 License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-0078D6.svg" alt="Platform: Windows, macOS, Linux" />
    <img src="https://img.shields.io/badge/Stack-Tauri%20v2%20%C2%B7%20Rust%20%C2%B7%20React%2019-6366f1.svg" alt="Tauri v2, Rust, React 19" />
    <a href="https://github.com/HeronKyaw/modelfolio/releases"><img src="https://img.shields.io/github/v/release/HeronKyaw/modelfolio?include_prereleases&label=Release" alt="Latest Release" /></a>
  </p>
  <p>
    <a href="#features">Features</a> ·
    <a href="#supported-gateways">Supported Gateways</a> ·
    <a href="#installation">Installation</a> ·
    <a href="#development">Development</a> ·
    <a href="#roadmap">Roadmap</a> ·
    <a href="#documentation">Docs</a>
  </p>
</div>

Modelfolio tracks models across all of your cloud and local AI gateways in one fast, offline-capable desktop workspace—without cloud accounts, telemetry, or plaintext API keys. Built with Tauri v2, Rust, and React 19, it stores secrets strictly in your OS keyring and caches your catalog locally in SQLite.

---

## Features

### Overview & Multi-Gateway Catalog
- **Overview Dashboard** — Default home screen with catalog KPIs, recent sync updates, per-gateway health cards, and pinned favorites.
- **Unified Model Catalog** — Virtualized table across OpenAI-compatible gateways and local Ollama instances with rich provider metadata (context window, input/output USD pricing per 1M tokens, published dates, and Ollama parameter size, quantization, and disk size).
- **Notes, Aliases, Tags & Search Operators** — Add private local aliases, notes, favorites, and custom tags to any model, and filter instantaneously using operators like `tag:coding`, `gateway:openrouter`, `is:new`, `is:favorite`, `is:removed`, and `is:hidden`.
- **Command Palette (`Ctrl+K` / `⌘K`)** — Fuzzy-search models, aliases, gateways, tags, and workspace actions from anywhere in the app.

### Updates Feed, Watchlist & Matrix
- **Updates Feed** — Grouped timeline of **added**, **removed**, and **returned** models across syncs with a sticky 7-day pulse & active gateways rail, per-batch read acknowledgement, and pagination.
- **Watchlist Alerts** — Define custom glob or substring watch rules (`claude*`, `*:free`, `deepseek`) scoped globally or per gateway, with priority OS notifications when matching models appear.
- **Gateway Matrix** — Side-by-side comparison grid showing which models are shared across multiple gateways or exclusive to one, complete with inline pricing and spec hints.

### Inspection, Probing & Code Snippets
- **Quick Model Ping** — Test any model with a 1-token chat probe directly from the detail drawer to verify live reachability and measure round-trip latency (`ms`).
- **Syntax-Highlighted Code Snippets** — Copy ready-to-run `cURL`, `Python`, and `TypeScript` snippets pre-filled with the gateway base URL and model ID (using `$API_KEY` placeholders—never real secrets).

### Security, Tray & Portability
- **OS Keyring Secrets** — API keys are stored exclusively in **Windows Credential Manager**, **macOS Keychain**, or **Linux Secret Service**, held in `zeroize` memory buffers while in use, and never written to `config.json`, SQLite, backups, logs, or IPC payloads.
- **System Tray & Background Sync** — Scheduled background refreshes (configurable interval) with optional OS notifications and opt-in minimize-to-tray on close.
- **Portable Config Backup & Catalog Export** — Export/import gateways, settings, tags, watch rules, and model notes as a portable JSON bundle (explicitly excluding API keys), or export filtered catalog views to JSON/CSV.

---

## Supported Gateways

| Gateway / Provider | Kind | Catalog Endpoint | Ping Endpoint | Auth | Parsed Metadata |
| --- | --- | --- | --- | --- | --- |
| **OpenRouter** | `openai_compat` | `/v1/models` | `/v1/chat/completions` | Bearer token (optional) | Context length, prompt & completion pricing, owner, created date |
| **Groq** | `openai_compat` | `/v1/models` | `/v1/chat/completions` | Bearer token | Context length, owner, created date |
| **Together AI** | `openai_compat` | `/v1/models` | `/v1/chat/completions` | Bearer token | Context length, pricing (when reported), owner |
| **Fireworks AI** | `openai_compat` | `/v1/models` | `/v1/chat/completions` | Bearer token | Context length, owner, created date |
| **LiteLLM / Self-Hosted Proxies** | `openai_compat` | `/v1/models` | `/v1/chat/completions` | Bearer token (optional) | Model ID, owner, created date, extended OpenAI fields |
| **Ollama (Local / LAN)** | `ollama` | `/api/tags` | `/api/chat` | None | Parameter size (`8B`, `70B`), quantization (`Q4_K_M`), disk size |

> *Security Policy: HTTPS is strictly required for all remote gateways. Plain `http://` is permitted only for `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost`. URLs with embedded credentials, query strings, or fragments are rejected.*

---

## Installation

Download the latest installer for your OS from [GitHub Releases](https://github.com/HeronKyaw/modelfolio/releases):

- **Windows (`x64`):** `Modelfolio_<version>_x64-setup.exe` (NSIS) or `Modelfolio_<version>_x64_en-US.msi` (MSI)
- **macOS:** `Modelfolio_<version>_*.dmg`
- **Linux (`x64`):** `modelfolio_<version>_amd64.AppImage` or `modelfolio_<version>_amd64.deb`

See the [Getting Started Guide](docs/getting-started.md) for setup, first gateway configuration, and keyboard shortcuts.

> **Unsigned Community Builds Note:** Public release installers are currently unsigned. On Windows SmartScreen, click **More info → Run anyway**; on macOS, right-click the app → **Open** (or remove the quarantine attribute if needed).

---

## Development

**Prerequisites:** Node.js 22+, Rust 1.88+ (MSVC Build Tools on Windows; `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf` on Linux).

```powershell
# Install workspace Tauri CLI and frontend dependencies
npm install
npm --prefix frontend install

# Launch desktop app in hot-reload dev mode
npm run dev

# Run backend lint/tests, frontend tests & verify production build
npm run backend:clippy
npm run backend:test
npm run frontend:test
npm run frontend:build

# Build desktop installers (.exe / .msi / .dmg / .AppImage / .deb)
npm run build
```

<details>
<summary>Repository Structure</summary>

```text
model-gate/
├── frontend/                   # React 19 + TypeScript + Tailwind CSS v4 UI
│   ├── app/                    # Components, Zustand stores, IPC client, search/snippet helpers
│   └── test/                   # Vitest UI & feature tests
├── backend/                    # Tauri v2 + Rust core
│   └── src/
│       ├── commands/           # Tauri IPC commands (catalog, gateways, tags, watch, changelog, settings)
│       ├── providers/          # OpenAI-compatible & Ollama catalog/ping adapters
│       ├── store/              # Atomic config.json, SQLite cache, OS keyring secrets, tags
│       ├── platform/           # OS-specific tray & window integration
│       └── {diff,net,paths,search,watch}.rs
├── installer/icons/            # App icons for Windows, macOS, and Linux bundles
├── docs/                       # User, architecture, gateway, developer, and release guides
└── .github/workflows/          # 3-OS CI & GitHub Release pipeline
```

</details>

---

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the full milestone breakdown.

- **v0.1 — Initial Cross-Platform Release (Complete):** Overview dashboard, OpenAI-compatible & Ollama gateways, OS-keyring secrets, Updates Feed & Watchlist alerts, Gateway Matrix, Quick Ping, syntax-highlighted code snippets, tags/notes/aliases, portable backup & CSV/JSON export, system tray & background sync, and 3-OS release installers.
- **v0.2 — Deeper Provider & Diff Coverage:** Native Anthropic / Google Gemini catalog adapters, custom per-gateway HTTP headers, price/context change detection in Updates Feed, and batch model ping with latency history.
- **Future / Exploring:** Local MCP server for AI coding agents, optional manual release check, and workspace profiles.

---

## Documentation

| Guide | Covers |
| --- | --- |
| [Getting Started](docs/getting-started.md) | Installing Modelfolio, adding gateways, search operators, shortcuts, watchlist, ping, and backups |
| [System Architecture](docs/architecture.md) | Frontend/backend separation, security & URL policy, SQLite + Keyring storage, and background sync |
| [Gateways & Providers](docs/gateways.md) | Supported gateway kinds, endpoint resolution, parsed metadata, quick ping, and adding new adapters |
| [Developer Guide](docs/development.md) | Toolchain setup, npm/cargo scripts, engineering invariants, and testing conventions |
| [Release & Packaging Guide](docs/releasing.md) | Version bumping, 3-OS GitHub Actions pipeline, tag releases, and local bundle verification |

---

## License, Privacy & Security

- **License:** Dual-licensed under the [MIT License](LICENSE-MIT) or [Apache License 2.0](LICENSE-APACHE), at your option.
- **Privacy:** Zero telemetry, analytics, crash reporting, or update phone-home. Modelfolio only ever contacts the gateway base URLs you explicitly configure.
- **Secrets & Storage:** API keys live exclusively in your OS secure store under service `"modelfolio"` and are zeroized in memory after each request. Local catalog data is stored in `%APPDATA%\modelfolio` (Windows), `~/Library/Application Support/modelfolio` (macOS), or `$XDG_DATA_HOME/modelfolio` (Linux).
