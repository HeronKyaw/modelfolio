# Developer Guide

## 1. Prerequisites

- **Node.js:** v22+ with `npm`
- **Rust:** 1.88+ stable toolchain (`clippy` component recommended)
- **OS Tooling:**
  - **Windows:** Visual Studio C++ Build Tools (MSVC) and Microsoft Edge WebView2 Runtime (pre-installed on Windows 11).
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`).
  - **Linux (Ubuntu/Debian):**
    ```bash
    sudo apt-get update
    sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
    ```

---

## 2. Installing Dependencies & Running Locally

```powershell
# 1. Install workspace Tauri CLI (@tauri-apps/cli)
npm install

# 2. Install frontend packages (React 19, Vite 6, Tailwind CSS v4, Zustand, Vitest)
npm --prefix frontend install

# 3. Launch full Tauri desktop app in hot-reload development mode
npm run dev
```

Root convenience scripts in `package.json`:

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `cd backend && npx tauri dev` | Launches Vite dev server (`http://localhost:5173`) + Rust backend + desktop window |
| `npm run build` | `cd backend && npx tauri build` | Builds frontend production bundle + OS installers |
| `npm run frontend:dev` | `npm --prefix frontend run dev` | Runs Vite frontend dev server standalone |
| `npm run frontend:build` | `npm --prefix frontend run build` | Runs `tsc -b && vite build` |
| `npm run frontend:test` | `npm --prefix frontend test` | Runs Vitest UI and feature tests (`frontend/test/`) |
| `npm run backend:check` | `cargo check --manifest-path backend/Cargo.toml` | Fast Rust compile check |
| `npm run backend:clippy` | `cargo clippy --manifest-path backend/Cargo.toml -- -D warnings` | Strict Rust linter (warnings treated as errors) |
| `npm run backend:test` | `cargo test --manifest-path backend/Cargo.toml` | Runs all Rust unit tests |

---

## 3. Engineering Conventions & Invariants

- **Folder Layout:** Keep `frontend/` (React 19 + TypeScript + Tailwind CSS v4) and `backend/` (Tauri v2 + Rust) strictly separated—never create `src-tauri/`.
- **OS Isolation:** Keep all OS-specific Rust code inside `backend/src/platform/`.
- **Security Invariants:**
  - API keys live exclusively in the OS keyring (`keyring` + `zeroize`) under service `"modelfolio"`—never in `config.json`, `cache.sqlite`, IPC responses, logs, backups, snippets, or toasts.
  - HTTPS is required for remote URLs; plain `http://` is permitted only for `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost`.
  - Zero telemetry, analytics, or update phone-home.
- **On-Disk Compatibility:** Preserve compatibility with `%APPDATA%\modelfolio` (`config.json`, `cache.sqlite`, `exports/`) and the `"modelfolio"` keyring service across upgrades.
- **Pre-Commit Verification:** Before finishing any change, always run:
  ```powershell
  cargo test --manifest-path backend/Cargo.toml
  npm --prefix frontend run build
  ```
  (And `npm run backend:clippy` + `npm run frontend:test` to match CI.)

---

## 4. Testing Notes

- **Backend (`cargo test --manifest-path backend/Cargo.toml`):** Covers URL validation (`net.rs`), catalog diffing (`diff.rs`), glob/substring watchlist matching (`watch.rs`), search query parsing (`search.rs`), provider JSON parsing (`providers/`), and SQLite cache migrations/queries (`store/cache.rs`) using temporary directories via `tempfile`.
- **Frontend (`npm run frontend:test`):** Runs Vitest (`jsdom` + Testing Library) over `frontend/test/catalog.test.tsx` and `frontend/test/features.test.ts` covering catalog rendering, search operators, feed grouping, watchlist rules, and code snippet generation.
- **Theme Tokens:** System, Dark, and Light theme variables and customizable accent tokens live in `frontend/app/styles/theme.css` and `frontend/app/lib/theme.ts`.
