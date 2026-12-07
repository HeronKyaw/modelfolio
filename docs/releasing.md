# Releasing & Packaging Modelfolio

This guide covers version management, the automated 3-OS GitHub Actions pipeline, and local desktop bundle builds.

---

## 1. Version Synchronization

Before tagging a release (e.g., `v0.1.0`), ensure the version number matches across all four manifests:

1. `package.json` (`"version"`)
2. `frontend/package.json` (`"version"`)
3. `backend/Cargo.toml` (`version = "..."`)
4. `backend/tauri.conf.json` (`"version"`)

Also update `CHANGELOG.md` with a matching `## v<version>` section summarizing **What's New** and **Bug Fixes**.

---

## 2. Automated 3-OS CI & Release Pipeline (`.github/workflows/ci.yml`)

The workflow runs on pushed version tags matching `v*` or when triggered manually via **Actions → CI & Release → Run workflow (`workflow_dispatch`)**.

### `verify-and-build` Matrix
Runs in parallel across `windows-latest`, `macos-latest`, and `ubuntu-latest`:

1. Installs Node.js 22, stable Rust (`clippy`), and Linux Tauri system libraries (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`) on Ubuntu.
2. Installs root and frontend npm dependencies.
3. Runs `npm run frontend:test` and `npm run frontend:build`.
4. Runs `cargo clippy --manifest-path backend/Cargo.toml -- -D warnings` and `cargo test --manifest-path backend/Cargo.toml`.
5. Builds native bundles via `npm run build` (`tauri build`).
6. Uploads platform artifacts (`modelfolio-windows`, `modelfolio-macos`, `modelfolio-linux`).

### `publish-release` Job
Runs automatically on `refs/tags/v*` after all three OS builds succeed:

1. Downloads and flattens all bundle artifacts into `dist-release/`.
2. Publishes a GitHub Release via `softprops/action-gh-release@v2` with auto-generated release notes and attached installers:
   - **Windows:** `Modelfolio_<ver>_x64-setup.exe` (NSIS), `Modelfolio_<ver>_x64_en-US.msi` (WiX)
   - **macOS:** `Modelfolio_<ver>_*.dmg`
   - **Linux:** `modelfolio_<ver>_amd64.AppImage`, `modelfolio_<ver>_amd64.deb`

---

## 3. Creating a Release Tag

```powershell
# Verify everything locally first
npm run backend:clippy
npm run backend:test
npm run frontend:test
npm run frontend:build

# Commit version bump & CHANGELOG.md, then tag and push
git tag v0.1.0
git push origin main --tags
```

---

## 4. Building Installers Locally

To build native installers on your own machine:

```powershell
npm install
npm --prefix frontend install
npm run build
```

Generated bundles are written under `backend/target/release/bundle/`:
- Windows: `nsis/*.exe`, `msi/*.msi`
- macOS: `dmg/*.dmg`
- Linux: `appimage/*.AppImage`, `deb/*.deb`

> **Code Signing:** Public community releases are currently unsigned. Commercial Authenticode (Windows) or Apple Developer ID notarization (macOS) can be added later via GitHub Secrets without changing the core Tauri build layout.
