# Getting Started with Modelfolio

This guide walks through installing Modelfolio and using its core workflows across Windows, macOS, and Linux.

---

## 1. Installing Modelfolio

Download the installer matching your operating system from [GitHub Releases](https://github.com/HeronKyaw/modelfolio/releases):

| Platform | Installer Format | Notes |
| --- | --- | --- |
| **Windows (`x64`)** | `Modelfolio_<ver>_x64-setup.exe` (NSIS) or `Modelfolio_<ver>_x64_en-US.msi` (MSI) | Requires Windows 10/11 and Microsoft Edge WebView2 Runtime (pre-installed on Windows 11). |
| **macOS** | `Modelfolio_<ver>_*.dmg` | Drag **Modelfolio.app** to **Applications**. |
| **Linux (`x64`)** | `modelfolio_<ver>_amd64.AppImage` or `modelfolio_<ver>_amd64.deb` | Requires a Secret Service daemon (e.g., `gnome-keyring` or `KWallet`) for OS keyring API key storage. |

> **Unsigned Community Builds Note:** Public release installers are currently unsigned. On Windows SmartScreen, click **More info → Run anyway**. On macOS, right-click the app and select **Open**.

---

## 2. Adding Your First Gateway

1. Click **Add Gateway** (or press `Ctrl+N` / `⌘N`).
2. Enter a display **Name** (e.g., `OpenRouter`, `Groq`, or `Local Ollama`).
3. Choose the **Gateway Kind**:
   - **OpenAI-compatible (`openai_compat`):** Any provider exposing `/v1/models` and `/v1/chat/completions` (OpenRouter, Groq, Together AI, Fireworks AI, LiteLLM, vLLM, LM Studio, or self-hosted proxies).
   - **Ollama (`ollama`):** Local or LAN Ollama instances exposing `/api/tags` and `/api/chat`.
4. Enter the **Base URL**:
   - Remote gateways **must** use `https://` (e.g., `https://openrouter.ai/api` or `https://api.groq.com/openai/v1`).
   - Plain `http://` is allowed **only** for `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost` (e.g., `http://localhost:11434`).
5. *(Optional)* Enter your **API Key**. Modelfolio saves it directly into your OS keyring (**Windows Credential Manager**, **macOS Keychain**, or **Linux Secret Service**)—never in `config.json` or SQLite.
6. Save and sync. The initial sync imports all current models quietly without flooding your Updates Feed.

---

## 3. Searching, Tagging & Annotating Models

- **Catalog Search & Operators:** Press `/` to focus the catalog filter bar. Combine free-text terms (which match model IDs, aliases, notes, and owners) with structured operators:
  - `tag:coding` — Filter by built-in or custom tag
  - `gateway:openrouter` — Filter by gateway name
  - `is:new` — Models first seen within your configured "NEW" window (default 7 days)
  - `is:favorite` — Starred models
  - `is:removed` — Models previously seen on a gateway that disappeared on a later sync
  - `is:hidden` — Models you chose to hide from default catalog views
- **Per-Model Annotations:** Click any row to open the **Model Detail Drawer**, where you can assign a private **Alias**, write **Notes**, toggle **Favorite** / **Hidden**, and attach **Tags**.
- **Command Palette:** Press `Ctrl+K` (`⌘K` on macOS) from anywhere to fuzzy-jump to models, aliases, gateways, tags, or workspace actions.

### Keyboard Shortcuts

| Windows / Linux | macOS | Action |
| --- | --- | --- |
| `Ctrl+K` | `⌘K` | Open Command Palette |
| `/` | `/` | Focus catalog filter |
| `Ctrl+R` | `⌘R` | Sync selected gateway (or all enabled gateways) |
| `Ctrl+N` | `⌘N` | Add gateway |
| `Ctrl+B` | `⌘B` | Toggle sidebar |
| `Ctrl+,` | `⌘,` | Open Settings |

---

## 4. Updates Feed, Watchlist Alerts & Gateway Matrix

- **Updates Feed:** Review grouped timelines of **added**, **removed**, and **returned** models across syncs. Use the sticky 7-day pulse & active gateways rail to spot churn at a glance, and acknowledge entries per batch or all at once.
- **Watchlist Alerts:** Open **Watchlist** to add glob or substring patterns:
  - Substring match (no `*`): `deepseek` matches `deepseek/deepseek-r1`.
  - Wildcard glob (contains `*`): `claude*` matches IDs starting with `claude`; `*:free` matches IDs ending with `:free`; `*llama-4*` matches anywhere.
  - Scope each rule globally or to a specific gateway, and enable priority OS notifications when matching models arrive.
- **Gateway Matrix:** Open **Matrix** to compare models side-by-side across all configured gateways—instantly identifying models shared across multiple providers vs. exclusive to a single gateway, along with inline pricing and spec hints.

---

## 5. Quick Model Ping & Code Snippets

Inside the **Model Detail Drawer**:

- **Quick Ping:** Click **Ping** to send a minimal 1-token chat completion probe (`/v1/chat/completions` for OpenAI-compatible gateways, `/api/chat` for Ollama) and verify live reachability and round-trip latency (`ms`). The latest ping result is cached locally in SQLite.
- **Code Snippets:** Switch between **cURL**, **Python**, and **TypeScript** tabs to copy ready-to-run snippets pre-filled with the gateway's base URL and model ID. Snippets always use environment variable placeholders (e.g., `$API_KEY`) and never expose stored keyring secrets.

---

## 6. System Tray, Background Sync & Backups

- **Background Sync:** Configure the refresh interval (minimum 15 minutes, default 60 minutes) and background OS notification preferences in **Settings** (`Ctrl+,` / `⌘,`).
- **System Tray:** Enable **Minimize to tray on close** in **Settings** to keep Modelfolio running quietly in the background when you close the main window. Click the tray icon (or launch Modelfolio again) to restore the window.
- **Portable Config Backup:** In **Settings**, export your gateways, settings, tags, watch rules, and model notes/aliases to a portable JSON bundle—explicitly excluding API keys so it is safe to move between machines.
- **Catalog Export:** Export your currently filtered catalog view to **JSON** or **CSV** (saved into your local `exports/` folder or chosen path).
