# System Architecture

Modelfolio maintains a strict separation between its React 19 frontend (`frontend/`) and its Tauri v2 + Rust backend (`backend/`), intentionally avoiding any `src-tauri/` directory.

---

## 1. High-Level Layers

| Layer | Location | Responsibilities |
| --- | --- | --- |
| **UI & State** | `frontend/app/` | React 19 + TypeScript UI, Zustand stores (`useCatalogStore`, `useUiStore`), Tailwind CSS v4 tokens (`styles/theme.css`), virtualized catalog table (`@tanstack/react-virtual`), Command Palette (`cmdk`), syntax-highlighted snippets (`lib/snippets.ts`, `lib/highlight.tsx`), and typed Tauri IPC client (`ipc/client.ts`). |
| **Command API** | `backend/src/commands/` | `#[tauri::command]` handlers split by domain: `catalog.rs`, `gateways.rs`, `tags.rs`, `watch.rs`, `changelog.rs`, and `settings.rs`. |
| **Provider Adapters** | `backend/src/providers/` | Gateway fetch & metadata parsers (`openai.rs` for `/v1/models` + `/v1/chat/completions`, `ollama.rs` for `/api/tags` + `/api/chat`). |
| **Storage & Secrets** | `backend/src/store/` | Atomic `config.json` (`config.rs`), offline SQLite cache in WAL mode (`cache.rs`), OS keyring wrapper (`secrets.rs`), and built-in/custom tag rules (`tags.rs`). |
| **Core Domain** | `backend/src/` | URL security policy (`net.rs`), catalog diff engine (`diff.rs`), glob/substring watchlist matcher (`watch.rs`), query parser (`search.rs`), and OS data paths (`paths.rs`). |
| **OS Isolation** | `backend/src/platform/` | All OS-specific desktop/tray integrations (`tray.rs`, `mod.rs`) isolated away from portable domain code. |

---

## 2. Security Model & Network Policy

Modelfolio is designed as a strictly local-first tool with zero cloud dependencies:

- **Zero Telemetry:** No analytics, crash reporters, or update phone-home requests exist anywhere in the codebase. The shared `reqwest::Client` (built with `rustls` and system roots) only ever contacts gateway base URLs explicitly saved by the user.
- **Strict URL Policy (`backend/src/net.rs`):**
  - `https://` is required for all remote hosts.
  - Plain `http://` is permitted **only** for `localhost`, `127.0.0.1`, `[::1]` / `::1`, and `*.localhost`.
  - URLs containing embedded credentials (`user:pass@`), query strings (`?key=...`), or fragments (`#...`) are rejected before any request is made or saved.
- **Keyring-Only Secrets (`backend/src/store/secrets.rs`):**
  - API keys are stored under service `"modelfolio"` in **Windows Credential Manager** (`windows-native`), **macOS Keychain** (`apple-native`), or **Linux Secret Service** (`sync-secret-service`).
  - `config.json` stores only an opaque `secret_id` reference (e.g., `modelfolio/<uuid>`), never the key itself.
  - Loaded keys are wrapped in `zeroize::Zeroizing<String>` so secret memory buffers are wiped when dropped after each HTTP request.
  - API keys never appear in `config.json`, `cache.sqlite`, portable backup bundles, code snippets, IPC responses, logs, or UI toasts.

---

## 3. Background Sync & Tray Lifecycle (`backend/src/lib.rs`)

- **Single Instance:** `tauri-plugin-single-instance` ensures launching Modelfolio while already running unminimizes, shows, and focuses the existing `main` window.
- **Background Scheduler:** On startup, an async Tokio loop checks every 15 seconds whether `next_bg_fetch` is due (initial check 90 seconds after launch, then every `background_interval_min` minutes, floored at 15 minutes). If no manual fetch is currently in flight, enabled gateways are refreshed via `spawn_fetches(..., Trigger::Background, ...)`.
- **Diff & Watchlist Notifications:** First-ever syncs of a newly added gateway are flagged as `imported: true` so they populate the catalog without generating noisy changelog entries or OS notifications. Subsequent syncs record `added`, `removed`, and `returned` entries in SQLite and evaluate enabled `watch_rules` for priority notifications.
- **Minimize to Tray:** When `settings.minimize_to_tray` is enabled, `WindowEvent::CloseRequested` prevents closing and hides the window while keeping the system tray icon and background sync loop alive.

---

## 4. On-Disk Storage Layout (`backend/src/paths.rs`)

Modelfolio stores all local state in the OS-standard application data directory:

- **Windows:** `%APPDATA%\modelfolio`
- **macOS:** `~/Library/Application Support/modelfolio`
- **Linux:** `$XDG_DATA_HOME/modelfolio` (default `~/.local/share/modelfolio`)

```text
<data_dir>/
├── config.json         # Gateways (with secret_id refs, no keys) & app settings (atomic temp + rename writes)
├── cache.sqlite        # Offline SQLite catalog (WAL mode): models, metadata, annotations, ping status, tags, watch rules, changelog, gateway health
└── exports/            # Default directory for exported catalog JSON/CSV and portable config backups
```

> **Corrupt Config Protection:** If `config.json` becomes unreadable on startup, `Config::load_or_default` preserves the original file with a `.corrupt` backup before initializing defaults.
