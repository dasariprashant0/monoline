# Native spike (`@monoline/native`, private)

The M4 React Native spike: Button, Input and Switch on React Native primitives, with the token values read from `packages/tokens/dist/native.json` and the prop names of `@monoline/react`. Findings and the go / no-go / defer decision: [ADR 0023](../../docs/decisions/0023-react-native.md).

Not a workspace and not published. It is in the root Biome lint and format check (`npm run lint`, which CI runs), through `biome.jsonc`, which extends the root config. It is not in the root typecheck (`typecheck:examples` included), tests or build, nor in CI's example jobs. So a root Biome change can fail CI on these files, and whoever makes that change fixes them. It has its own `package.json` and lockfile because React Native, Jest and react-native-web are installed only here.

It reaches outside its folder in four places that nothing in the gate checks, so expect them to rot: `native.json` from `packages/tokens/dist/` (`src/theme.tsx`, the tests, `scripts/render.ts`), `scripts/lib/cdp.ts` and the root's `node_modules/axe-core` (`scripts/render.ts`), and the root `tsconfig.scripts.json` (`tsconfig.scripts.json`). Before trusting it again, re-run the steps below and diff `src/contracts.ts` against its web sources. iOS and Android device rendering is **unverified**: no simulator or emulator was available. What runs is the component code under React Native's Jest preset, and the same code in Chrome through react-native-web.

## Layout

| Path | What |
|---|---|
| `src/theme.tsx` | `ThemeProvider` (`theme`, `accent`), `useTheme()` and `useReducedMotion()`. Values come from `native.json` by relative import. |
| `src/contracts.ts` | The unions shared with the web (`ButtonVariant`, `Size`, `ThemeName`, `Accent`), copied for now; ADR 0023 says why. |
| `src/button.tsx`, `input.tsx`, `switch.tsx` | The three components: `Pressable`, `TextInput`, a `Pressable` track. `role` and `aria-*` props. |
| `src/*.test.tsx` | React Native Testing Library under Jest. |
| `src/demo.tsx`, `web/main.tsx`, `index.html` | The page the web build renders: every variant and state, and a switch that sets the theme. |
| `vite.config.ts` | The web build: `react-native` aliased to `react-native-web`. |
| `scripts/render.ts` | Chrome: roles and states (`aria-invalid` included), what the web does with `hitSlop`, token colours in warm and dark, the focus ring, axe, console errors; screenshots in `dist/shots/`. |
| `biome.jsonc` | Nested Biome config: the repo's rules, and Button skipped by `noReactNativeRawText` (it wraps strings in a Text). |

## Run it

From the repo root, once: `npm install --cache "$TMPDIR/npm-cache"` (the render check reads `node_modules/axe-core` there). Then:

```bash
cd examples/native-spike
npm install --cache "$TMPDIR/npm-cache"
npm run typecheck
npm test
npm run build
npm run render       # needs Chrome; in the agent sandbox run it outside the sandbox
```

`npm run dev` serves the page at http://localhost:5173/.
