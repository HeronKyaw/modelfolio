# Changelog

All notable changes to Modelfolio are documented in this file.

## v0.1.0

### What's New
- **Cross-Platform Desktop App (Tauri v2 + Rust + React 19):** Native desktop catalog for Windows, macOS, and Linux with custom adaptive titlebar, system/dark/light themes, customizable accent colors, and single-instance window focus handling.
- **Overview Dashboard:** Default home view surfacing catalog KPIs, recent sync changes, per-gateway health cards, and pinned favorite models.
- **OpenAI-Compatible & Ollama Gateways:** Connect any `/v1/models` provider (OpenRouter, Groq, Together AI, Fireworks AI, LiteLLM, self-hosted proxies) or local Ollama (`/api/tags`) instance with strict URL validation (HTTPS required; plain `http://` restricted to `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost`).
- **OS Keyring Secret Storage:** Stores API keys exclusively in Windows Credential Manager, macOS Keychain, or Linux Secret Service (`keyring`) under service `"modelfolio"`, using `zeroize` memory buffers during requests—never writing keys to `config.json`, SQLite, backups, logs, or IPC payloads.
- **Rich Model Metadata:** Parses provider-reported context lengths, prompt/completion pricing (USD per 1M tokens), published timestamps, and Ollama parameter sizes, quantizations, and disk sizes.
- **Updates Feed & Watchlist Alerts:** Grouped timeline tracking **added**, **removed**, and **returned** models with a sticky 7-day pulse & active gateways rail, per-batch read acknowledgement, pagination, and custom glob/substring watch rules (`claude*`, `*:free`, `deepseek`) with priority OS notifications.
- **Gateway Matrix:** Side-by-side comparison grid showing shared vs. exclusive models across configured gateways with inline pricing and spec hints.
- **Quick Model Ping:** 1-token chat probe directly from the model detail drawer (`/v1/chat/completions` or `/api/chat`) to verify live reachability and measure latency (`ms`).
- **Syntax-Highlighted Code Snippets:** Ready-to-run `cURL`, `Python`, and `TypeScript` snippets pre-filled with the gateway base URL and model ID using safe `$API_KEY` placeholders.
- **Per-Model Annotations, Tags & Search Operators:** Private local aliases, notes, favorites, hidden toggles, built-in and custom tags, and query operators (`tag:`, `gateway:`, `is:new`, `is:favorite`, `is:removed`, `is:hidden`) plus `Ctrl+K` / `⌘K` Command Palette.
- **System Tray & Background Sync:** Configurable background refresh interval (minimum 15 minutes), optional OS notifications for catalog changes, and opt-in minimize-to-tray on window close.
- **Portable Backup & Catalog Export:** Export/import gateways, settings, tags, watch rules, and model annotations as a portable JSON bundle (explicitly excluding API keys), and export filtered model lists to JSON or CSV.
- **Automated 3-OS CI & Release Pipeline:** GitHub Actions matrix verifying frontend tests/builds, `cargo clippy`, and `cargo test`, and publishing Windows (`.exe`, `.msi`), macOS (`.dmg`), and Linux (`.AppImage`, `.deb`) installers on `v*` tags.
