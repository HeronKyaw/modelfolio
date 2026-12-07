# Modelfolio

A local-only catalog for AI gateways and models. Built with **Tauri v2**, **Rust**, and **React 19 + Tailwind CSS v4** — zero cloud, zero telemetry, OS-keyring secrets.

- **Windows** (Credential Manager), **macOS** (Keychain), and **Linux** (Secret Service) are supported.
- API keys live only in the OS key store — never on disk, never in `config.json`, SQLite, or IPC payloads.

## Features

- **Gateways** — OpenAI-compatible (`/v1/models`: OpenRouter, Groq, Together, LiteLLM, Fireworks, self-hosted proxies) and Ollama (`/api/tags`).
- **OS Keyring Secrets** — entered once, stored in the OS secure store. `config.json` contains only a `secret_id` reference, never the key.
- **Tags as Groups** — tag gateways and models; filter from the sidebar or search bar. Favorites and Hidden are built-in protected tags.
- **Changelog Inbox** — every fetch diffs against the SQLite cache (**added** / **removed** / **returned**) with unread indicators and one-click jump.
- **Background Sync & Toasts** — scheduled background refreshes emit OS notifications when changes are found (manual refreshes never fire OS notifications; initial gateway imports are silent).
- **Command Palette (`Ctrl+K` / `⌘K`)** — fuzzy-search models, gateways, tags, and actions.
- **Compare & Export** — find models available across multiple gateways or unique to one gateway, and export selected or filtered views to JSON/CSV.

## Security Model

- Zero telemetry, analytics, or update phone-home.
- HTTPS required; `http://` only for `localhost` / `127.0.0.1` / `[::1]`.
- TLS via **rustls** with system roots.
- Keys are held in `zeroize` memory buffers while in use and wiped after each request.
- URLs with embedded credentials, query strings, or fragments are rejected.

## Search Operators

`llama 70b`, `tag:coding`, `gateway:openrouter`, `is:new`, `is:favorite`, `is:removed`, `is:hidden`.

## Shortcuts

| Windows / Linux | macOS | Action |
| --- | --- | --- |
| `Ctrl+K` | `⌘K` | Open Command Palette |
| `/` | `/` | Focus catalog filter |
| `Ctrl+R` | `⌘R` | Refresh selected gateway (or all) |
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
├── backend/              # Tauri v2 + Rust core (store, providers, diff, net, commands)
├── installer/icons/      # App icons for desktop bundling
└── .github/workflows/    # CI & release pipeline
```

## License

Distributed under the [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE) license, at your option.
