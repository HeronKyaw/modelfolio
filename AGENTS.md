# Modelfolio Agent Rules

- Folder layout MUST stay `frontend/` (React 19 + TypeScript + Tailwind v4) and `backend/` (Tauri v2 + Rust) — never create `src-tauri/`.
- Keep all OS-specific Rust code inside `backend/src/platform/`.
- Security invariants:
  - API keys live exclusively in the OS keyring (`keyring` + `zeroize`) — never in `config.json`, SQLite, IPC responses, logs, or toasts.
  - HTTPS required; `http://` only for `localhost` / `127.0.0.1` / `[::1]`.
  - Zero telemetry, analytics, or update phone-home.
- Preserve on-disk data compatibility in `%APPDATA%/modelfolio` (`config.json`, `cache.sqlite`, `exports/`) and keyring service `"modelfolio"`.
- Before finishing any change, run `cargo test --manifest-path backend/Cargo.toml` and `npm --prefix frontend run build`.
