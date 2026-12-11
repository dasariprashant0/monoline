# Compatibility

Where Monoline works today, and the command that showed it. Every row is earned the same way (MISSION hard rule 7): a consumer app on that platform installs `@monoline/css` and `@monoline/react` from packed tarballs (`npm pack`, not workspace links), builds, and renders the representative set.

Last run: 2026-12-10, Monoline 0.5.0, Node 26.10, Chrome 158, macOS. Re-run with:

```bash
npm install --cache "$TMPDIR/npm-cache"
```

```bash
npm run build
```

```bash
npm run install-smoke
```

`install-smoke` needs network access to the npm registry and a local Chrome, so run it outside a sandbox. Add `--starter vite|next|astro|react-router` or `--react 18|19` to run one cell.

## Levels

- **supported**: a consumer app on it installs from the packed tarball, builds, and renders the representative set, by the command named in the row.
- **limited**: works, with the gap named in the row.
- **experimental**: runs, but outside the gate or with partial evidence.
- **unsupported**: not provided.
- **unverified**: not run here; the row says why.

The representative set is `ThemeProvider` with `themeScript`, Button, Field with Input, Switch, Checkbox, Select, Tabs, Dialog, DropdownMenu, Tooltip, Toast and Slider ([`scripts/install-smoke/demo.tsx`](../scripts/install-smoke/demo.tsx)). `install-smoke` copies that file into each starter, so every platform renders the same set.

## What `install-smoke` checks, per starter and React version

1. Installs the two tarballs and the requested React major into a copy of [`examples/starters/<name>`](../examples/starters/), then runs the starter's own `npm run build` (with its type check: `tsc`, `astro check` or `next build`).
2. Serves the build the way it ships (`next start`, `react-router-serve`, or a static host for `dist/`) and fetches `/`: `<head>` holds the inline script, byte for byte what the installed `themeScript({accent: 'teal'})` returns, and `<html>` has no hard-coded `data-theme`.
3. Opens the page in headless Chrome with JavaScript off and finds every part of the set in the server HTML (frameworks that render on the server or at build time).
4. Opens it again with JavaScript on: waits for React to hydrate, finds every part of the set, clicks the Dialog trigger and waits for the `<dialog>` to open, and requires zero console errors, uncaught exceptions or failed requests.
5. Records every `data-accent` written to `<html>` from the first byte: the first write must happen before `<body>` exists (so before the first paint) and every later value must equal the hydrated one, `teal`.
6. Server-renders a Dialog with a Button in Node from both the ESM `import` and the CommonJS `require` entry points, and type-checks the installed package under `moduleResolution: node16` for `.mts` and `.cts` files.

Next also checks that its root layout is the getting-started guide's `nextLayout` snippet, character for character ([ADR 0013](decisions/0013-ssr-theme-init.md)), and that Card, Badge, Alert and Button rendered by a Server Component are in the served HTML.

## Platforms

| Platform | Level | Versions run | React | Theme script goes in | Command |
|---|---|---|---|---|---|
| Vite SPA | supported | Vite 7.3 | 18.3, 19.3 | `index.html` `<head>`, at build time by a `transformIndexHtml` hook in [`vite.config.ts`](../examples/starters/vite/vite.config.ts) | `npm run install-smoke -- --starter vite` |
| Next.js App Router, Server Components and client components | supported (React 19 only) | Next 15.5 | 19.3 | Root layout, a Server Component ([`app/layout.tsx`](../examples/starters/next/app/layout.tsx)) | `npm run install-smoke -- --starter next` |
| Astro, React islands, static build | supported | Astro 5.18, @astrojs/react 4.4 | 18.3, 19.3 | `<script is:inline set:html={themeScript(...)} />` in the page `<head>` ([`index.astro`](../examples/starters/astro/src/pages/index.astro)) | `npm run install-smoke -- --starter astro` |
| React Router, framework mode with server rendering | supported | React Router 7.18 | 18.3, 19.3 | Root `Layout` ([`app/root.tsx`](../examples/starters/react-router/app/root.tsx)) | `npm run install-smoke -- --starter react-router` |
| Electron | experimental (local only, not in CI; macOS 27.2.1 arm64; last run 2026-12-12) | Electron 45.7.0 (Chromium 156) | 19.3 | `index.html` `<head>` at build time by `transformIndexHtml` in [`vite.config.ts`](../examples/starters/electron/vite.config.ts), allowed by a `sha256` in the CSP `<meta>`; the app is served from `app://bundle/` | `npm run install-smoke:desktop -- --app electron` |
| Tauri | experimental (local only, not in CI; macOS 27.2.1 arm64, WKWebView; last run 2026-12-12) | Tauri 2.13.0 (wry 0.58.2), Rust 1.100.1 | 19.3 | `index.html` `<head>` at build time by `transformIndexHtml` in [`vite.config.ts`](../examples/starters/tauri/vite.config.ts); Tauri adds its hash to the CSP in `tauri.conf.json` | `npm run install-smoke:desktop -- --app tauri` (needs Rust) |
| React Native (iOS, Android) | unsupported: no `@monoline/native` package ([ADR 0023](decisions/0023-react-native.md)). Device rendering unverified: no simulator or emulator was run | | | | |
| Expo | unsupported: no `@monoline/native` package ([ADR 0023](decisions/0023-react-native.md)); Expo was not run | | | | |

Next.js App Router needs React 19, so the Next row has no React 18 run. Astro was run with its default static output, rendered at build time; Astro's server output (an adapter) was not run.

The desktop rows come from `npm run install-smoke:desktop` ([ADR 0022](decisions/0022-desktop-shells.md)): it installs the tarballs into [`examples/starters/electron`](../examples/starters/electron) and [`examples/starters/tauri`](../examples/starters/tauri), builds each app, and a self-check inside the shell's own web view checks the representative set (23 checks: the accent before and after React renders, every part in the DOM, the Dialog, menu, Tooltip, Toast, Switch and Checkbox operated) under a strict CSP with no `'unsafe-inline'`. Both run React 19 only. Not run: Windows and Linux (Electron, Tauri on WebView2 and WebKitGTK), dev-server mode, packaged or signed apps. Keyboard focus is not checked in either shell (the Electron window is hidden); the Chrome e2e suite covers focus. A strict CSP needs `img-src data:` for the paper texture and the Select chevron.

The React Native spike ([`examples/native-spike`](../examples/native-spike), private, not a workspace) runs Button, Input and Switch under React Native's Jest preset and in Chrome through react-native-web; its results are in ADR 0023, not here, because no consumer can install it.

## Features

| Feature | Level | Where it was shown | Command |
|---|---|---|---|
| Server rendering | supported | Next, React Router and Astro: every part of the set is in the HTML with JavaScript off. Node: `renderToString` of a Dialog and Button from the package. | `npm run install-smoke` |
| Server Components import | supported in Next.js | [`app/page.tsx`](../examples/starters/next/app/page.tsx) is a Server Component that imports Card, Badge, Alert and Button from the package root and renders them; `next build` passes with no client-boundary error and the served HTML holds all four. Other Server Component frameworks were not run. | `npm run install-smoke -- --starter next` |
| Theme set before the first paint (no flash) | supported | All four starters: the first `data-accent` is written while `<head>` is parsed and equals the hydrated value. The computed look (colours, font, corners, density, direction) is checked separately by `npm run test:css-browser`, section "First paint" ([ADR 0013](decisions/0013-ssr-theme-init.md)). | `npm run install-smoke` |
| ESM entry point | supported | `import * as m from '@monoline/react'` renders on the server in every starter folder. | `npm run install-smoke` |
| CommonJS entry point | supported | `require('@monoline/react')` renders on the server in every starter folder. | `npm run install-smoke` |
| TypeScript, `moduleResolution: node16` | supported | `.mts` and `.cts` files both get the package's real types. | `npm run install-smoke` (runs `scripts/check-package-types.ts`) |
| TypeScript, `moduleResolution: bundler` | supported | The Vite, Next and React Router builds type-check with `bundler` resolution and `skipLibCheck: false`; Astro's with `astro check` on Astro's strict preset. | `npm run install-smoke` |
| React 18 | supported (Vite, Astro, React Router) | 18.3 in three starters; Next.js App Router does not run on it. | `npm run install-smoke -- --react 18` |
| React 19 | supported | 19.3 in all four starters. | `npm run install-smoke -- --react 19` |
| Strict Content Security Policy, no `'unsafe-inline'` | experimental | Electron (script hash in a CSP `<meta>`) and Tauri (`tauri.conf.json`); needs `img-src data:`. No web starter sets a policy. | `npm run install-smoke:desktop` |
| Tokens for React Native, `native.json` | unsupported until `@monoline/tokens` is published (M6) | Generated by `npm run tokens`, exported as `@monoline/tokens/native.json`; the package is private. | `npm run test:tokens` |

## What these runs do not show

- Only the Dialog is opened in the browser. Select, DropdownMenu, Tooltip and Toast are rendered and hydrated but not opened; their behaviour is covered by `npm test` and the docs-site browser runs, which do not install from a tarball.
- The Toast viewport renders only on the client (Radix renders it after hydration), so it is checked after hydration, not in the server HTML.
- An inline theme script under a Content Security Policy needs a `nonce` or a hash; no web starter sets a policy ([ADR 0013](decisions/0013-ssr-theme-init.md), consequences). The desktop starters do, with a hash.
- One machine (macOS, Chrome). Firefox and WebKit run in `scripts/e2e/cross-browser/smoke.mjs` (the `cross-browser` CI job), against the docs site, not the starters.
