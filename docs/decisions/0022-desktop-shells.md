# 0022: Desktop shells: Electron and Tauri get a starter and a smoke, not a package

Status: proposed (M4, 2026-12-10). Electron is proven on macOS arm64. The Tauri app run waits for a Rust toolchain on this Mac; its web frontend is proven.

## Context

- MISSION M4 asks for Electron and Tauri smoke apps, because "both render web content, so this is cheap", and a compatibility doc with only verified claims (hard rule 7: a platform is supported only after a consumer app installs the packed tarball, builds, and renders the representative set).
- Neither had ever been run. What a desktop shell changes for a web kit, and what nothing in the repo tested:
  - **The page origin.** Electron apps usually load `index.html` from `file://`; Tauri serves its own `tauri://localhost` (macOS) protocol. Chromium refuses ES module scripts from `file://` in a normal browser.
  - **A strict Content Security Policy.** Both shells' security guides ask for one. `themeScript` is an inline script ([ADR 0013](0013-ssr-theme-init.md) names the CSP cost but nothing checked it), and the kit's CSS and JavaScript had never run under one.
  - **The engine.** Electron is Chromium, which `npm run e2e` already covers. Tauri on macOS is WKWebView (Safari's engine), which nothing in the repo runs.
  - **No server.** Neither shell has a server to render `<head>`, so `themeScript` must reach the HTML at build time.
- The user decided (M4 shared rules): Electron runs from its own `install-smoke:desktop` command, not inside the default `install-smoke`; the user installs Rust themselves, and without it the Tauri work stops after the web frontend.
- The representative set (shared rules, decision 7): `ThemeProvider` with `themeScript`, Button, Field + Input, Switch, Checkbox, Select, Tabs, Dialog, DropdownMenu, Tooltip, Toast, Slider.

## Options

| | A. "It is a browser" | B. A desktop package | C. Starters, a recipe and a smoke (chosen) |
|---|---|---|---|
| What | No desktop code; point at the Chrome e2e and say Electron is Chromium | `@monoline/desktop`: CSP helper, `file://`-safe theme init, a sync from the OS theme (`nativeTheme`) | `examples/starters/electron` and `examples/starters/tauri`, and `scripts/install-smoke/desktop.ts`, which installs the tarballs into each and runs the app |
| Evidence | None for `file://`, CSP or the sandboxed renderer; none at all for WKWebView | Only as good as its own tests | The app runs in the shell's own web view and checks itself |
| New code | 0 | A published package with its own API, versions and tests | About 260 lines in two starters, a 150-line script and a 95-line self-check; the representative set is the web smoke's `demo.tsx`; no change to any package |
| Maintenance | None, and the claim can go stale silently | High: a second public surface, tied to two shells' release cycles | A separate command, about 110 s and a 129 MB download per Electron run; Rust for Tauri |

**A** fails hard rule 7. Chrome e2e says nothing about module scripts from `file://`, a CSP, or a sandboxed renderer, and the first Electron run below failed on a CSP that A would never have tried.

**B** answers a need that did not show up. Both web packages ran unchanged inside Electron; the only adjustments were one CSP source and where `themeScript` is injected, both a few lines of app config. A package would also have to pick a side in each shell's own APIs (preload scripts, IPC, Tauri plugins), which belong to the app.

## Decision

Option C. Monoline treats a desktop shell as a web page with no server, and proves it with a starter per shell and a smoke that installs the packed tarballs:

- **Renderer.** Each starter is the Vite starter's shape (Monoline from npm, CSS from `@monoline/css`): `src/main.tsx` renders `<ThemeProvider accent="teal">` around a small Button and Dialog demo in `src/demo.tsx`. At smoke time the script copies the web smoke's representative set, `scripts/install-smoke/demo.tsx`, over `src/demo.tsx`, as `run.ts` does for the web starters, so desktop and web render the same set. `vite.config.ts` injects `themeScript({accent: 'teal'})` into `<head>` with `transformIndexHtml`, the same options as `<ThemeProvider accent="teal">`.
- **Electron** (`main.js`): `BrowserWindow` with Electron's security defaults written out (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), no preload, and `loadFile('dist/index.html')`. `file://` works: Vite's `base: './'` makes asset URLs relative, and Electron runs the built `<script type="module" crossorigin>` from `file://` (verified below), so no custom protocol is needed. The CSP is a `<meta>` written at build time: `default-src 'self'; script-src 'self' 'sha256-<themeScript>'; img-src 'self' data:`.
- **Tauri 2** (`src-tauri/`): a debug build with `npx tauri build --debug --no-bundle`. The CSP is in `tauri.conf.json` (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:`); Tauri adds the hashes of inline scripts in the built HTML to it, so the starter computes none. One Rust command, `report(json, code)`, prints the self-check's result and exits.
- **The self-check** is one file, `scripts/install-smoke/desktop-smoke.ts`, which the script copies over each starter's `src/smoke.ts`. As committed, `src/smoke.ts` is an empty stub, so a starter builds on its own and a normal build ships no check code. `src/main.tsx` imports it first, so it runs before React: it records `<html>` as the inline script left it, then checks `data-accent="teal"` before React renders and again after `ThemeProvider` hydrates, the CSS paints the teal `--accent`, each component's root is in the DOM, the Dialog trigger opens a `<dialog open>` and its Close button closes it, the DropdownMenu opens a menu, a pointer move over Save shows the Tooltip, Show toast shows a Toast, and nothing reached `console.error`, `error`, `unhandledrejection` or `securitypolicyviolation`. Electron's main process reads the result with `webContents.executeJavaScript('window.__monolineSmoke')` and adds every `console-message` at error or warning level, which also catches what the page cannot see itself (a blocked inline script). Tauri gets the result through `window.__TAURI_INTERNALS__.invoke('report', ...)`, because tauri-driver (WebDriver) does not run on macOS.
- `scripts/install-smoke/desktop.ts [--app electron|tauri]` packs `@monoline/css` and `@monoline/react`, copies each starter to a temp dir with `demo.tsx` and the self-check copied in, installs the tarballs, builds, checks that `<head>` holds the installed tarball's `themeScript({accent: 'teal'})` verbatim, runs the app hidden (`MONOLINE_SMOKE=1`) and reads the JSON line. Without `cargo` it builds and checks the Tauri frontend, prints `SKIP tauri app run`, and does not fail.

### Dependencies

All are dev dependencies of the starter that needs them, installed in the temp consumer dir; nothing is added to the root or to a package.

| Dependency | Where | Why |
|---|---|---|
| `electron` ^45.7.0 | electron starter | The shell itself. Electron 45 has no postinstall: the 129 MB binary comes from GitHub on first launch, so the script runs its `install.js` as a timed step, with the cache inside the temp dir. |
| `@tauri-apps/cli` ^2.13.0 | tauri starter | Runs `beforeBuildCommand` and then cargo with the `custom-protocol` feature, which embeds `frontendDist`; a plain `cargo build` points the app at the dev server URL instead. A dev dependency so the version is pinned per app rather than a global install. |
| crates `tauri` 2, `tauri-build` 2 | tauri starter `Cargo.toml` | The shell and its build step. No plugins. |
| `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react*` | both | The same as `examples/starters/vite`. |

Not added: `@tauri-apps/api` (one `invoke` call; the `__TAURI_INTERNALS__` global is always injected. It is internal, so a Tauri update can rename it; the documented alternative, `app.withGlobalTauri`, injects the whole API bundle into the page), electron-builder or Forge (nothing is packaged), tauri-driver (no macOS support), a preload script (the check needs no Node access).

## Consequences

- **Supported (verified): Electron 45.7.0 (Chromium 156) on macOS 27 arm64**, loading the built app from `file://` with the CSP above and the security defaults on: installs from the tarballs, builds, and renders the representative set, 20 of 20 checks, no console error or warning.
- **CSP needs `img-src data:`.** Monoline's CSS draws the paper texture (`base.css`) and the Select chevron (`select.css`) as `data:` SVG images; under `default-src 'self'` both are blocked and logged as errors (first run, below). Everything else ran under `style-src 'self'` (through `default-src`) with no `'unsafe-inline'`: the floating layer and React set styles through the CSSOM, which CSP does not govern. The docs' CSP guidance, when it is written, should name `img-src data:` and the script hash.
- **The script hash follows the options and the version** (ADR 0013): a stale hash blocks `themeScript`, the first paint loses the app's accent, and the check fails on it (mutation, below). The starter computes the hash in `vite.config.ts` from the installed package, so an upgrade rebuilds it.
- **Keyboard focus is not checked in the shells.** A hidden window never has focus, so `focus()` fires no focus event there: the first Tooltip check (`focus()`) failed for that reason and the check now uses a pointer move. Focus return, Tab order and focus-shown tooltips are covered by the Chrome e2e, not by this smoke.
- **Tauri is unverified.** Rust is not installed on this Mac (`cargo --version`: command not found; no `~/.cargo/bin`). The Tauri web frontend installs from the tarballs and builds with `themeScript` inline; the app has never been compiled or run, so nothing is known yet about WKWebView differences, the Tauri CSP rewriting, or whether timers run in a window that is not shown (the starter's window is visible for that reason). These are the open questions for the first run.
- **Not covered:** Windows and Linux (Electron, and Tauri's WebView2 and WebKitGTK), Electron's dev server mode (`loadURL` of `vite`), packaged and signed apps, and Electron versions before 45 (`main.js` uses the `console-message` event object that 45 introduced; the positional arguments print a deprecation warning).
- **Cost of the smoke:** a separate command, never in `check` or the default `install-smoke`. One Electron run downloads 129 MB (259 MB unpacked) into a temp dir and takes about 80 s, most of it install and download. Tauri keeps its cargo output in `$TMPDIR/monoline-desktop-cargo-target` between runs, outside the repo; the first compile time is not measured yet. `examples/starters/*` package ranges are already bumped by `scripts/release.ts`, so the new starters follow releases.
- No package changed, so `check`, `test`, `build` and `size` are unaffected.

## Evidence

Machine: macOS 27.2.1 arm64, Node 26.10.0, npm 11.19.1. Commands from the repo root after `npm install --cache "$TMPDIR/npm-cache"` and `npm run build`, outside the sandbox.

| Run | Command | Result |
|---|---|---|
| 1 | `node scripts/install-smoke/desktop.ts --app electron` | FAIL, 18 of 20: Chromium blocked two `data:` images under `default-src 'self'` (2 console errors), and `focus()` showed no Tooltip in the hidden window. Fixed with `img-src 'self' data:` and a pointer move. |
| 2 | same, `KEEP_SMOKE_DIR=1` | PASS, 20 of 20, 0 console errors or warnings; 110.6 s wall. The built `<head>`: CSP `<meta>` first, then the module script, the stylesheet, then the inline `themeScript`. |
| 3 | `MONOLINE_SMOKE=1 node_modules/.bin/electron .` in the kept app, second launch | exit 0 in 2.9 s |
| 4 | mutation: `themeScript` not injected, rebuilt and run | `ok: false`; only the first check fails: `{"rendered":false}` (no accent before React). `ThemeProvider` still sets teal after hydration, which is why the "before" check exists. |
| 5 | mutation: CSP hash replaced with `'sha256-stale'` | `ok: false`; the first check fails, and the console has the two CSP errors (invalid source, inline script blocked) |
| 6 | `node scripts/install-smoke/desktop.ts` (both apps) | exit 0, 109.4 s wall. Electron PASS 20 of 20, 0 console errors or warnings; install 33.3 s, download 41.7 s (129 MB zip, 259 MB unpacked), build 3.4 s, run 4.0 s. Tauri: install 8.6 s, build 3.2 s, `<head>` holds the tarball's `themeScript` verbatim; `SKIP tauri app run: cargo not found`. |

| 7 | the same, on commit 32db227 (each starter then held its own full set) | exit 0, 134.8 s wall. Electron PASS 20 of 20, 0 console errors or warnings; install 26.8 s, download 51.3 s, build 5.0 s, run 14.6 s. Tauri frontend: install 17.6 s, build 11.1 s; app run skipped (no cargo). |
| 8 | the same, after merging the lead branch (`ea0942d`): the starters keep a small demo, the script copies `demo.tsx` and `desktop-smoke.ts` in | exit 0, 101.8 s wall. Electron PASS 20 of 20 against `demo.tsx`, 0 console errors or warnings; install 24.3 s, download 50.9 s (128 MB), build 4.3 s, run 4.5 s. Tauri frontend: install 9.1 s, build 3.8 s; app run skipped (no cargo). |
| 9 | each starter's committed `src/` and `vite.config.ts` (stub `smoke.ts`, small demo), built with `npm run build` in an installed temp app | both exit 0; no `__monolineSmoke` or `__TAURI_INTERNALS__` in `dist/assets/*.js` |

An earlier version of run 6 failed with Electron's run killed after 90 s: Electron 45 has no postinstall, so it downloaded the binary inside the timed app run. The script now downloads it as its own step.

The Electron user agent reported by the page: `... Chrome/156.0.8078.129 Electron/45.7.0 ...`.

## Action items

1. [ ] The user installs Rust (`rustup`); then `node scripts/install-smoke/desktop.ts --app tauri` compiles and runs the Tauri app, and this ADR records the result, the first compile time and any WKWebView difference before it is accepted.
2. [ ] The lead adds `"install-smoke:desktop": "node scripts/install-smoke/desktop.ts"` to the root `package.json` and the rows to `docs/compatibility.md`.
3. [ ] When the docs get a CSP section: `script-src` hash or nonce for `themeScript`, and `img-src data:`.
