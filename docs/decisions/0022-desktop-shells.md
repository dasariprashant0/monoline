# 0022: Desktop shells: Electron and Tauri get a starter and a smoke, not a package

Status: proposed (M4, 2026-12-12), revised after an independent review (accept with changes). Electron and Tauri both run the representative set from the packed tarballs on macOS arm64; both are **experimental**, because the desktop smoke runs locally and is not part of CI (user decision).

## Context

- MISSION M4 asks for Electron and Tauri smoke apps, because "both render web content, so this is cheap", and a compatibility doc with only verified claims (hard rule 7: a platform is supported only after a consumer app installs the packed tarball, builds, and renders the representative set).
- Neither had ever been run. What a desktop shell changes for a web kit, and what nothing in the repo tested:
  - **The page origin.** Electron apps often load `index.html` from `file://`, where a CSP `'self'` matches every `file:` URL on the disk (Electron security checklist, item 18, which asks for a custom protocol instead). Tauri serves its own protocol (`tauri://localhost` on macOS).
  - **A strict Content Security Policy.** Both shells' security guides ask for one. `themeScript` is an inline script ([ADR 0013](0013-ssr-theme-init.md) names the CSP cost but nothing checked it), and the kit's CSS and JavaScript had never run under one.
  - **The engine.** Electron is Chromium, which `npm run e2e` already covers. Tauri on macOS is WKWebView (Safari's engine), which nothing else in the repo runs.
  - **No server.** Neither shell has a server to render `<head>`, so `themeScript` must reach the HTML at build time.
- User decisions (M4 shared rules and review): the desktop smoke is its own command, `npm run install-smoke:desktop`, not part of the default `install-smoke`; it stays local, with no CI job; the user installed Rust for the Tauri run.
- The representative set is the web smoke's [`scripts/install-smoke/demo.tsx`](../../scripts/install-smoke/demo.tsx): `ThemeProvider` with `themeScript`, Button, Field + Input, Switch, Checkbox, Select, Tabs, Dialog, DropdownMenu, Tooltip, Toast, Slider.

## Options

| | A. "It is a browser" | B. A desktop package | C. Starters with a smoke hook, and a smoke script (chosen) | D. Clean starters, and a fixture that patches in the smoke |
|---|---|---|---|---|
| What | No desktop code; point at the Chrome e2e and say Electron is Chromium | `@monoline/desktop`: CSP helper, theme init without a server, a sync from the OS theme (`nativeTheme`) | `examples/starters/{electron,tauri}`: each main process has a smoke branch that runs only with `MONOLINE_SMOKE=1`; `scripts/install-smoke/desktop.ts` copies in `demo.tsx` and the self-check, installs the tarballs, builds and runs each app | The same starters without any smoke code; `scripts/install-smoke/desktop/` holds a patched `main.js` and a `report` command that the script writes over the starter's before building |
| Evidence | None for the origin, CSP or the sandboxed renderer; none at all for WKWebView | Only as good as its own tests | The app runs in the shell's own web view, under the starter's own main process, and checks itself | The page is checked, but under the fixture's main process, not the starter's |
| New code | 0 | A published package with its own API, versions and tests | 353 lines in the two starters (`wc -l`), a 167-line script and a 109-line self-check; no change to any package | About the same, plus a second copy of each main process to keep in step |
| Maintenance | None, and the claim can go stale silently | High: a second public surface, tied to two shells' release cycles | A separate command; per run about 130 MB of Electron download, and for Tauri a 1.2 GB cargo target kept between runs | As C, plus a fixture that silently drifts from the starter it replaces |

**A** fails hard rule 7. Chrome e2e says nothing about the page origin, a CSP, or a sandboxed renderer, and the first Electron run below failed on a CSP that A would never have tried.

**B** answers a need that did not show up. Both web packages ran unchanged inside both shells; the only adjustments were CSP sources and where `themeScript` is injected, a few lines of app config. A package would also have to pick a side in each shell's own APIs (preload scripts, IPC, Tauri plugins), which belong to the app.

**C over D.** What the smoke is for is the starter a user copies: its protocol handler, CSP, window settings and Tauri config. D would replace exactly those files with a fixture, so a broken `app://` handler or a wrong CSP in the starter would pass. The price of C is that each starter's main process carries a short smoke branch, gated by `MONOLINE_SMOKE=1` and marked with a comment: about 30 lines in Electron's `main.js` and a 4-line command in Tauri's `main.rs`. The web frontend carries none: `src/smoke.ts` is an empty stub until the script copies the self-check over it.

## Decision

Option C. Monoline treats a desktop shell as a web page with no server, and proves it with a starter per shell and a smoke that installs the packed tarballs:

- **Renderer.** Each starter is the Vite starter's shape (Monoline from npm, CSS from `@monoline/css`): `src/main.tsx` renders `<ThemeProvider accent="teal">` around a small Button and Dialog demo in `src/demo.tsx`. At smoke time the script copies `scripts/install-smoke/demo.tsx` over `src/demo.tsx`, as `run.ts` does for the web starters, so desktop and web render the same set. `vite.config.ts` injects `themeScript({accent: 'teal'})` into `<head>` with `transformIndexHtml`, the same options as the provider.
- **Electron** (`main.js`): the app is served from `app://bundle/` by `protocol.handle`, with the scheme registered as `standard` and `secure` (`registerSchemesAsPrivileged`) so it has an origin and module scripts load; the handler serves only files inside `dist/`. The window sets `contextIsolation: true`, `nodeIntegration: false` and `sandbox: true` (Electron's defaults, written out; there is no preload), denies every `window.open` (`setWindowOpenHandler`) and every navigation (`will-navigate`), per checklist items 13 and 14. The CSP is a `<meta>` written at build time: `default-src 'self'; script-src 'self' 'sha256-<themeScript>'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`. With `MONOLINE_SMOKE=1` the window is hidden.
- **Tauri 2** (`src-tauri/`): a debug build with `npx tauri build --debug --no-bundle`. The CSP is in `tauri.conf.json`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src ipc: http://ipc.localhost; object-src 'none'; base-uri 'none'; form-action 'none'`. Tauri adds the hash of each inline script in the built HTML to `script-src` (verified, mutation T2). One Rust command, `report(json, code)`, prints the self-check's result and exits; it is registered only when the app runs with `MONOLINE_SMOKE=1`. **Electron runs hidden; the Tauri window is shown** while the smoke runs (about 2 s).
- **The self-check** is one file, `scripts/install-smoke/desktop-smoke.ts`, copied over each starter's empty `src/smoke.ts`. `src/main.tsx` imports it first, so it runs before React. It records `<html>` as the inline script left it, then checks:
  - `data-accent="teal"` before React renders, and again after `ThemeProvider` hydrates;
  - the computed `--accent` on `<html>` is one of teal's three values (a computed-style read: the stylesheet loaded and its accent rule applied; no pixels are sampled, because a hidden window need not paint);
  - each component's root is in the DOM;
  - the Dialog trigger opens a `<dialog open>` and Close closes it; Actions opens a menu and Escape closes it; clicking the Switch and the Checkbox flips `aria-checked`; a pointer move over Save shows the Tooltip; Show toast shows a Toast;
  - nothing reached `console.error`, `error`, `unhandledrejection` or `securitypolicyviolation`.
- **Reporting.** Electron's main process reads the result with `webContents.executeJavaScript('window.__monolineSmoke')`, waits 100 ms for console events still in flight, and adds what only it can see: every `console-message` (errors, and any non-string level, fail the run; warnings are reported in the JSON and do not), and every `app://` request it could not serve (fails the run; mutation 3). Tauri gets the result through `window.__TAURI_INTERNALS__.invoke('report', ...)`, because tauri-driver (WebDriver) does not run on macOS; that global was present without `app.withGlobalTauri` (verified by every passing Tauri run).
- `scripts/install-smoke/desktop.ts [--app electron|tauri]` packs `@monoline/css` and `@monoline/react`, copies each starter to a temp dir with `demo.tsx` and the self-check, installs the tarballs, builds, checks that `<head>` holds the installed tarball's `themeScript({accent: 'teal'})` byte for byte, runs the app with `MONOLINE_SMOKE=1` and reads the JSON line. It prints the React, `tauri` and `wry` versions and the cargo target size. Without `cargo`, the default both-apps run builds and checks the Tauri frontend and prints `SKIP tauri app run`; `--app tauri` fails.

### Dependencies

All are dev dependencies of the starter that needs them, installed in the temp consumer dir; nothing is added to the root or to a package.

| Dependency | Where | Why |
|---|---|---|
| `electron` ^45.7.0 | electron starter | The shell. Electron 45 has no postinstall: its binary (129 MB zip, 259 MB unpacked) comes from GitHub on first launch, so the script runs its `install.js` as a timed step, with the cache inside the temp dir. |
| `@tauri-apps/cli` ^2.13.0 | tauri starter | Runs `beforeBuildCommand` and then cargo with the `custom-protocol` feature, which embeds `frontendDist` in the binary; without it a plain `cargo build` points the app at the dev server URL (unverified, Tauri docs). A dev dependency so the version is pinned per app rather than a global install. |
| crates `tauri` 2, `tauri-build` 2 | tauri starter `Cargo.toml` | The shell and its build step. No plugins. Resolved in the last run: `tauri` 2.13.0, `wry` 0.58.2, 406 crates. |
| `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react*` | both | The same as `examples/starters/vite`. |

Not added: `@tauri-apps/api` (one `invoke` call; `__TAURI_INTERNALS__` is internal, so a Tauri update can rename it, and the run fails loudly if it does; the documented alternative, `app.withGlobalTauri`, injects the whole API bundle into the page), electron-builder or Forge (nothing is packaged), tauri-driver (no macOS support), a preload script (the check needs no Node access).

No `Cargo.lock` is committed, as no starter commits a `package-lock.json`: the smoke installs what a new consumer gets today, so a new `tauri` 2.x that breaks Monoline shows up as a failed run, not a pinned pass. The run prints the resolved `tauri` and `wry` versions and the crate count, so a change is visible next to its result.

## Consequences

- **Experimental: Electron 45.7.0 (Chromium 156.0.8078.129), macOS 27.2.1 arm64, React 19.3.1, last run 2026-12-12.** From `app://` with the CSP above, the three `webPreferences` named above, and navigation and new windows denied: installs from the tarballs, builds, and renders the representative set, 23 of 23 checks, 0 console errors or warnings, 0 missing files.
- **Experimental: Tauri 2.13.0 (wry 0.58.2, WKWebView), macOS 27.2.1 arm64, React 19.3.1, last run 2026-12-12.** Same set, 23 of 23 checks, 0 errors.
- **React 19 only.** Both starters' range is React 19, and the desktop smoke does not swap majors as the web smoke does; React 18 is not run in either shell.
- **No WKWebView difference** showed up against Chromium: the same 23 checks pass in both, under a CSP with no `'unsafe-inline'`. One Tauri run failed the Tooltip check: the first one, during which the Mac slept (a 2 s run took 612 s of wall time); the same binary then passed 6 of 6 runs and the cold-target run passed. Most likely the sleep (timers and `Date.now()` disagree across it), but that is not proven.
- **CSP needs `img-src data:`.** Monoline's CSS draws the paper texture (`base.css`) and the Select chevron (`select.css`) as `data:` SVG images; under `default-src 'self'` both are blocked (Electron run 1; Tauri mutation T1). Nothing needed `style-src 'unsafe-inline'`: the floating layer and React set styles through the CSSOM, which CSP does not govern. When the docs get a CSP section, it should name `img-src data:` and the script hash or nonce.
- **The script hash follows the options and the version** (ADR 0013): a stale hash blocks `themeScript`, the first paint loses the app's accent, and the check fails on it (mutation 2). The Electron starter computes the hash in `vite.config.ts` from the installed package; Tauri computes it at build.
- **Keyboard focus is not checked.** The Electron window is hidden and never has focus, so `focus()` fires no focus event (run 1); the Tooltip check uses a pointer move in both shells. Focus return, Tab order and focus-shown tooltips are covered by the Chrome e2e only.
- **Not covered:** Windows and Linux (Electron, and Tauri's WebView2 and WebKitGTK), dev-server mode in either shell, packaged and signed apps, React 18, and Electron versions where `console-message` passes positional arguments: Electron 45 prints a deprecation warning for them (seen here); per Electron's breaking-change notes they were deprecated in 35 and are removed in 47 (unverified here). `connect-src ipc: http://ipc.localhost` follows Tauri's docs; whether the IPC needs it under this CSP was not tested.
- **Cost of the smoke**, local only, never in `check`, CI or the default `install-smoke`:
  - Electron: about 130 MB downloaded into a temp dir per run; install, download, build and run took 101.8 s in run 8 and 155.7 s in run 14, where the download alone took 113.2 s (network).
  - Tauri: the first compile of 406 crates took 163.6 s wall (run 14, crate sources already downloaded) and leaves a 1.2 GB cargo target in `$TMPDIR/monoline-desktop-cargo-target`; later builds reuse it. The OS may clean `$TMPDIR`, which only costs a recompile. Free it with `rm -rf "$TMPDIR/monoline-desktop-cargo-target"`.
  - `examples/starters/*` package ranges are bumped by `scripts/release.ts`, so the starters follow releases.
- No package changed, so `check`, `test`, `build` and `size` are unaffected.

## Evidence

Machine: macOS 27.2.1 arm64, Node 26.10.0, npm 11.19.1, cargo and rustc 1.100.1. Commands from the repo root after `npm install --cache "$TMPDIR/npm-cache"` and `npm run build`, outside the sandbox (the sandbox cannot read `~/.cargo`). Runs 1 to 9 served Electron from `file://` and checked 20 items; from run 10 on, Electron uses `app://` and the self-check has 23.

| Run | Command | Result |
|---|---|---|
| 1 | `node scripts/install-smoke/desktop.ts --app electron` | FAIL, 18 of 20: Chromium blocked two `data:` images under `default-src 'self'` (2 console errors), and `focus()` showed no Tooltip in the hidden window. Fixed with `img-src 'self' data:` and a pointer move. |
| 2 | same, `KEEP_SMOKE_DIR=1` | PASS, 20 of 20, 0 console errors or warnings |
| 3 | `MONOLINE_SMOKE=1 node_modules/.bin/electron .` in the kept app, second launch | exit 0 in 2.9 s; Electron 45 printed the `console-message` deprecation warning for positional arguments |
| 4, 5 | mutations on the `file://` version: no `themeScript`; stale CSP hash | both `ok: false` on the first check; the stale hash also logged 2 CSP errors |
| 6, 7 | `node scripts/install-smoke/desktop.ts` (both apps), no Rust | exit 0; Electron PASS 20 of 20; Tauri frontend built, app skipped |
| 8 | the same, after merging `ea0942d` (shared `demo.tsx`) | exit 0, 101.8 s wall. Electron PASS 20 of 20, 0 console errors or warnings; install 24.3 s, download 50.9 s (128 MB), build 4.3 s, run 4.5 s. Tauri frontend: install 9.1 s, build 3.8 s. |
| 9 | each starter's committed `src/` and `vite.config.ts`, built with `npm run build` | both exit 0; no `__monolineSmoke` or `__TAURI_INTERNALS__` in `dist/assets/*.js` |
| 10 | `KEEP_SMOKE_DIR=1 node scripts/install-smoke/desktop.ts --app electron`, `app://` | PASS, 23 of 23, 0 console errors or warnings; React 19.3.1 |
| 11 | `node scripts/install-smoke/desktop.ts --app tauri`, first Rust run | FAIL, 19 of 20 (the Tooltip; the pre-review self-check). The Mac slept during it: 216 s of CPU in 6191 s of wall time, and the 2 s app run took 612 s, past a 120 s kill timer. Timings from this run are not used. |
| 12 | the run 11 binary, `MONOLINE_SMOKE=1`, 6 more times | 6 of 6 PASS, 20 of 20, 2 s each |
| 13 | Electron mutations in the kept run 10 app (M1 no `themeScript`, M2 stale hash, M3 `<link rel="stylesheet" href="./missing.css">`) | M1, M2: `ok: false`, exit 1, on the first check (M2 also 2 CSP errors). M3 at first: `ok: true`, because Chromium did not report the failed request as a console message; after `main.js` records every `app://` request it cannot serve: `ok: false`, exit 1, all 23 page checks passing, `missing: ["app://bundle/missing.css"]`. Unmutated: `ok: true` before and after. |
| 14 | `node scripts/install-smoke/desktop.ts` (both apps) on `3cd4029`, cargo target moved aside first | exit 0, 356.1 s wall. Electron PASS 23 of 23, 0 console errors, warnings or missing files; install 33.1 s, download 113.2 s (129 MB), build 4.4 s, run 5.0 s. Tauri PASS 23 of 23, 0 errors; install 24.4 s, build 163.6 s (first compile, 406 crates), run 4.5 s; `tauri` 2.13.0, `wry` 0.58.2, binary 28 MB, cargo target 1.2 GB. React 19.3.1 in both. |
| 15 | Tauri mutations in the kept run 11 app with `3cd4029`'s files, rebuilt with `npx tauri build --debug --no-bundle` | Unmutated: PASS 23 of 23. T1, `img-src data:` removed: `ok: false`, `csp: img-src data` (the Tauri CSP is enforced). T2, `dangerousDisableAssetCspModification: true`: `ok: false` on the first check, `{"rendered":false}` (without Tauri's hash, `themeScript` is blocked, so Tauri is what hashes it). Without `MONOLINE_SMOKE=1`: the same build was still running after 6 s (no `report` command to exit through). |
| 16 | `HOME` and `PATH` without cargo, `node scripts/install-smoke/desktop.ts --app tauri` | exit 1, `FAIL tauri: cargo not found ...; the web frontend built` |

User agents reported by the pages: Electron `... Chrome/156.0.8078.129 Electron/45.7.0 ...`; Tauri `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)`.

## Action items

1. [x] Rust installed; Tauri compiled and run (runs 11 to 16).
2. [x] `install-smoke:desktop` in the root `package.json` and AGENTS.md (941d3f3). The lead writes the Electron and Tauri rows in `docs/compatibility.md`.
3. [ ] When the docs get a CSP section: `script-src` hash or nonce for `themeScript`, and `img-src data:`.
