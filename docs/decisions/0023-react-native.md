# 0023: React Native: defer `@monoline/native`; the spike stays in `examples/`

Status: proposed (M4, 2026-12-10). Recommends **defer**. Nothing is published and nothing under `packages/*` changes.

## Context

- M4 asks for a time-boxed spike, not a product: a separate `@monoline/native` that shares tokens and TypeScript contracts with the web, never DOM components; Button, Input and Switch with React Native Testing Library; then a go / no-go ADR on cost, demand and maintenance ([MISSION.md](../MISSION.md) M4).
- What exists for React Native today: `packages/tokens/dist/native.json`, generated from `packages/tokens/src/tokens.ts` ([ADR 0014](0014-token-source-of-truth.md)): colours per theme × accent (3 × 8), and 51 unthemed values (sizes, spacing, durations, the `--ease` bezier). 12 tokens are left out (`$omitted`): fonts, `--focus-ring`, `--hatch`, display and heading sizes, `--measure`, shadows. `@monoline/tokens` is `private`, so none of it is installable by an app today.
- [ADR 0015](0015-styling-approach.md) found that React Native reach comes from the token values, not the styling layer. This ADR tests the next step: components.
- The spike is [`examples/native-spike`](../../examples/native-spike) (package name `@monoline/native`, `private`, own lockfile, not a workspace, not in CI or the gate), on the pattern of `examples/styling-poc`.
- No Xcode, iOS simulator, Android SDK or emulator exists here. Everything about iOS and Android devices below is **unverified**. What was run: the component code under React Native's own Jest preset, and the same code in headless Chrome through react-native-web.
- Skills used: `agentic-council:pathfinder-platform-audit` (the HIG, Material and web checklist behind "Platform audit" below), `engineering:architecture` (this record's format).

## What the spike built

| Piece | How | Lines (src) | Web counterpart (tsx + its CSS rules) |
|---|---|---|---|
| `ThemeProvider`, `useTheme`, `useReducedMotion` | Context over `native.json`, imported by relative path; `theme` and `accent` props | 62 | `theme-provider.tsx` (writes `data-*` on `<html>`; CSS does the rest) |
| Button | `Pressable`, `role="button"`, `aria-disabled`, `aria-busy`; 4 variants × 3 sizes; loading spinner hidden from assistive tech; hover via `onHoverIn/Out`; pressed scale; focus ring as `outline*` styles | 114 | 62 + 18 CSS rules |
| Input | `TextInput`; 3 sizes; `invalid`, `disabled`; `value` / `defaultValue` / `onValueChange` | 67 | 30 + 7 CSS rules (plus Field for the label) |
| Switch | `Pressable` track (`role="switch"`, `aria-checked`), 36 × 20 like the web, `hitSlop` to a 48 × 48 target; `checked` / `defaultChecked` / `onCheckedChange`; thumb animated with `Animated` at `--base` and `--ease`, instant under reduced motion | 133 | 152 + 4 CSS rules |
| Contracts | `ButtonVariant`, `Size`, `ThemeName`, `Accent`, copied (see "Contracts") | 12 | |

Per component the native file is about the size of the web TSX plus its CSS, because styles are code: 114 vs 62 + 18 rules for Button, 67 vs 30 + 7 for Input. Switch is smaller (133 vs 152) because the web one carries a hidden form checkbox that React Native has no use for.

The native components use React Native's `role` and `aria-*` props (`aria-label`, `aria-checked`, `aria-busy`, `aria-disabled`), which React Native maps to `accessibilityRole` / `accessibilityState` / `accessibilityLabel` and react-native-web maps to the same DOM attributes the web components render. So the accessibility props keep the web names.

## Evidence

All run on 2026-12-10, from `examples/native-spike` unless stated.

| Check | Command | Result |
|---|---|---|
| Install | `npm install --cache "$TMPDIR/npm-cache"` | 588 packages, `du -sh node_modules` 262 MB (react-native 33 MB, `@react-native/*` 21 MB, react-native-web 5 MB); 44 s |
| Types | `npm run typecheck` (src without the DOM lib; web entry; scripts) | passes, about 5 s |
| Tests | `npm test` (Jest 29, `@react-native/jest-preset`, RNTL 14) | 27 passed in 3 suites (Button 12, Input 8, Switch 7); 3.1 to 5.3 s wall over 4 runs |
| Tests can fail | 3 deliberate breaks (solid colour, switch toggle, input change and invalid border) | 7 tests failed; reverted. The spinner test below also fails without its fix |
| Web build | `npm run build` (Vite 7, `react-native` → `react-native-web`) | 462.65 KB JS, 139.68 KB gzip (React DOM, react-native-web and the demo) |
| Web render | `npm run render` (headless Chrome via `scripts/lib/cdp.ts`, outside the sandbox) | 30 of 30: 8 buttons with `role=button`, `aria-busy` and `aria-disabled` set; sm / lg heights 36 / 56 px from `--control-*`; `<input aria-label>`; disabled input read-only; `role=switch` with `aria-checked`, named by its label; 8 colour checks each in warm and dark equal to the `native.json` values; click toggles a switch; Tab gives the solid button a 2 px solid accent outline at 3 px; theme switched through `ThemeProvider`; axe-core 4.14 WCAG 2.2 AA: no violations in either theme; no console errors or warnings |
| Root gate | repo root: `npm run lint`, `npm run check`, `npm run build` | lint: 883 files, no findings. check: exit 0, 169 test files, 1,758 tests passed (1 todo). build: exit 0. Nothing at the root changed |

axe on the web render found one real bug that the Jest run could not: `ActivityIndicator` renders as an unnamed `progressbar` (`aria-progressbar-name`). The web Button hides its spinner, so the native one now has `aria-hidden` too. React Native's Jest preset mocks `ActivityIndicator` without its role, so the test checks the prop on the mocked element instead of the role.

### Contracts: a type-only import does not work

`import type {ButtonProps} from '../../../packages/react/src/components/button/button'`, with the spike's `lib: ["ES2023"]` (no DOM), fails in two ways (`npx tsc --noEmit -p .`):

1. It compiles 9 files of `packages/react/src` (button, input, field, label, `utils/slot`, `utils/overlay`, `utils/cx`, two `index.ts`), and their `@types/react` is the root's copy, not the spike's. Every JSX element then fails: `TS2322 ... Types of property 'style' are incompatible ... csstype/index").Property.ColumnRuleStyle`.
2. With `paths` forcing one `@types/react`, the same 9 files need the DOM lib: `TS2584 Cannot find name 'document'` (`utils/overlay.ts`), `TS2812 Property 'closest' does not exist on type 'HTMLElement'` (`label.tsx`).

So the unions are copied in `src/contracts.ts`, each marked `// spike: copied from <path>`. The web prop types extend `ButtonHTMLAttributes` and friends, so even a clean import would bring DOM prop names; only the unions are worth sharing.

What would have to move for "go": a DOM-free `packages/react/src/contracts.ts` (or a `contracts` export of `@monoline/tokens`) holding `ButtonVariant`, `ControlSize` (`'sm' | 'md' | 'lg'`), `Theme`, `Accent` and the `Name` shape, about 15 lines; `button.tsx`, `input.tsx`, `switch.tsx` and `theme-provider.tsx` import their unions from it (4 one-line edits); `@monoline/native` imports it by type through the package, not a relative path. `npm run check:variants` reads the unions from the component types, so it would need to follow the import (not measured).

`theme.tsx` indexes `native.colors[theme][accent]` with the copied unions, so a copied value that `native.json` does not have fails `tsc`. The other direction (a new accent in `tokens.ts` that the copy lacks) is not caught.

### Platform audit (`pathfinder-platform-audit`)

| Platform | Finding | Level |
|---|---|---|
| iOS (HIG), Android (Material 3) | Touch targets: HIG asks 44 pt, Material 48 dp. Switch: 48 × 48 through `hitSlop` (tested). Button `md` 48 and `lg` 56 pass; Button `sm` (36) and Input `sm` (36) fall short of both. Fix for "go": `hitSlop` on `sm`, or no `sm` on touch. | fail (sm) |
| iOS, Android | Dynamic Type / font scale: text scales (`allowFontScaling` default) but control heights are fixed `--control-*`, so large text would clip. Needs `minHeight` instead of `height`, unverified on a device. | warn |
| iOS, Android | The switch is drawn square in Monoline's style, not the platform switch. The role and state are the platform's (`role="switch"`, `aria-checked`), so VoiceOver and TalkBack should announce it as a switch: unverified. | warn |
| Web (react-native-web) | Roles, names, states, focus ring, axe WCAG 2.2 AA: verified above. | pass |
| App stores | No permissions, private APIs or purchases involved. | none |

### DESIGN.md rules that do not map to React Native

| Rule | On the web | In React Native |
|---|---|---|
| Monospace type (DM Mono, Space Mono) | web fonts in CSS | Fonts must be bundled into the app (`expo-font` or native assets). The spike uses `Menlo` (iOS), `monospace` (Android), `ui-monospace, monospace` (web); DM Mono is not shown anywhere. `--font-*` are omitted from `native.json`. |
| Focus ring (`--focus-ring`, 2 px accent, 3 px outside) | `:focus-visible` | `outline*` styles exist (React Native 0.77 and later). The spike hard-codes 2 and 3 because `--focus-ring` is a shorthand and omitted; "go" needs `focus-ring-width` and `focus-ring-offset` numbers in `native.json`. `onFocus` also fires on a mouse click on the web, so the ring shows on click (no `:focus-visible`). On phones focus only matters with a hardware keyboard or switch access: unverified. |
| Hover | `:hover` | `onHoverIn` / `onHoverOut`: web and pointer devices (iPad, desktop) only. |
| `prefers-reduced-motion` | one rule in `base.css` | `AccessibilityInfo.isReduceMotionEnabled()` and its change event, per animated component (`useReducedMotion` in `theme.tsx`). Each animation has to opt in; nothing global stops a new one. |
| `color-mix()`, `var()` chains | resolved by the browser | Resolved at build time into `native.json` (`--rule`, `--wash`, `--ink-*` arrive as `rgba()`), so they work. `--hatch` (a gradient) has no equivalent. |
| `aria-invalid` | on the input | React Native has no invalid state in its accessibility API. The spike's `invalid` is the danger border only, which breaks "colour is never the only signal" unless an error text sits next to it. "Go" needs a convention (an error `Text` the Input points to, `accessibilityHint`), not a prop. |
| `<label for>` | Field labels the input | No label element. Input and Switch take `aria-label` (required by their types unless Switch has a visible `label`). This is stricter than the web types, which do not require a name for these three. |
| `forced-colors`, `prefers-contrast: more` | `utilities.css` | No mapping. iOS "Increase Contrast" and Android "High contrast text" would need their own token set. |
| Font, corner and density options (`options.css`) | `data-font`, `data-radius`, `data-density` | Not in `native.json` (ADR 0014 action 5). The spike reads `--radius: 0` only. |
| Variant check ([ADR 0020](0020-variant-check.md)) | a script reads CSS selectors | Not needed: styles are a `Record<ButtonVariant, …>`, so a variant without styles fails `tsc`. |

Two small web inconsistencies the spike surfaced (no change made): `.btn:disabled` uses `opacity: 0.55` while the token `--opacity-disabled` is 0.5 (the spike uses the token), and `.input-sm` / `.input-lg` pad with raw `10px` / `18px`, which are not tokens (the spike uses `--s3` / `--s4`).

### Demand

| Source | Command | Result |
|---|---|---|
| ROADMAP | `docs/ROADMAP.md` line 19 | "Used by anyone: no evidence" |
| GitHub issues | `gh issue list` | could not run: the sandbox denies `~/.config/gh`. The public API instead (`GET /repos/dasariprashant0/monoline/issues?state=all`): 46 items, all pull requests from the project itself, 0 issues |
| npm, `@monoline/react` | `api.npmjs.org/downloads/point/last-year/@monoline/react` | 366 downloads, all since it was first published on 2026-11-16 (0.4.0). `@monoline/css`: 275 |
| npm, `@monoline/native` | `registry.npmjs.org/@monoline%2fnative` | 404: the name is unclaimed |

No one has asked for React Native. The download counts are of the web packages in their first month and say nothing about native demand.

## Options considered

### A. Go: publish `@monoline/native`

| Dimension | Assessment |
|---|---|
| Cost to reach the M4 bar | The 3 components exist. The representative set (decision 7 of the M4 rules) is 12; Select, Dialog, DropdownMenu, Tooltip, Toast, Tabs and Slider have no React Native primitive and would be built from `Modal`, `Pressable` and gesture code, each a new implementation. |
| Package changes | Publish `@monoline/tokens` (its `exports` already has `./native.json`) or copy `native.json` into `@monoline/native` at build; a DOM-free `contracts.ts` (above); `native.json` gains the focus ring numbers, fonts and options. Relative imports outside the app root would also need Metro `watchFolders`. |
| Compatibility claim | Hard rule 7 needs a consumer app that installs, builds and renders. That means a macOS CI runner with Xcode and an iOS simulator, and an Android emulator job. Neither exists. Without them iOS and Android stay unverified, so the package could only be "experimental". |
| Maintenance | A second implementation of every component; two test stacks (Vitest + axe for the web, Jest + RNTL here); React Native ships a minor about every two months (0.82 on 2025-10-08 to 0.89 on 2026-12-09: 7 minors in 14 months) and Expo an SDK about every three (54 on 2025-09-10 to 59 on 2026-12-09). In this spike alone, 0.89 moved the Jest preset out of `react-native` into `@react-native/jest-preset`, which still requires Jest 29 while Jest 30 is current, and RNTL 14 replaced `react-test-renderer` with a `test-renderer` peer. |

**Pros:** a real offer for React Native teams; the token pipeline already works for it; the accessibility props keep the web names.
**Cons:** doubles the component work with no evidence of a user; cannot be verified on a device here; ties releases to React Native's cadence.

### B. No-go: tokens only

`native.json` stays the React Native offer; the spike is deleted.

| Dimension | Assessment |
|---|---|
| Cost | None now. To be an offer at all, `@monoline/tokens` has to be published; today it is private, so React Native users get nothing installable. |
| Maintenance | `native.json` is generated and tested already (`npm run test:tokens`). |

**Pros:** no second implementation; the tokens stay the shared contract.
**Cons:** the measured evidence (what maps, what does not, the contract problem) goes with the code; a later decision starts again.

### C. Defer: the spike stays in `examples/` (recommended)

| Dimension | Assessment |
|---|---|
| Cost | None to the gate: not a workspace, not in CI, not in `check`. 262 MB installed only when someone runs it. |
| Maintenance | None promised. Like `examples/styling-poc`, it is evidence, re-run on demand, not kept in step with the kit. |
| What it keeps | A working answer to "what would native cost" for 3 components, the web render check, and the list of gaps above. |

**Pros:** keeps the evidence at no running cost; no claim the project cannot back.
**Cons:** it will drift with React Native versions; re-running it later may first need dependency updates.

## Trade-off analysis

The spike shows that the technical side is sound: the tokens carry over without hand-copying, the accessibility props keep their web names, the components pass their tests and render with the token colours and no axe violations on the web. The costs that decide it are not technical: every component would be built twice, and there is no device to prove the native rendering on, so "supported" is out of reach under hard rule 7. Against those costs there is no demand at all. Go would spend the most effort where there is the least evidence. No-go would throw away evidence that costs nothing to keep, and leaves React Native users with a private package. Defer keeps the evidence and makes no claim.

### Expo's web target or a Vite alias

The web render uses Vite with one alias (`react-native` → `react-native-web`) and two defines: `__DEV__`, and `global`, which react-native-web's `Animated` reads (the first render failed with `ReferenceError: global is not defined` until it was added). Expo's web target provides the same things. Installing `expo@58.1.2` with `react-native@0.88`, `react-native-web` and `react-dom` in an empty folder (the Expo SDK pairing of the day) took 518 packages and 353 MB, before any test tooling; the whole spike, Jest and RNTL included, is 588 packages and 262 MB. The alias is smaller and uses the Vite the repo already pins, so the spike uses it. Expo's own web build was not run, so "Expo web" is unverified as such; what is verified is react-native-web, which Expo uses.

## Decision

Defer. `examples/native-spike` stays as it is: private, outside the workspaces, CI and the gate. `native.json` stays a generated output of the private `@monoline/tokens`. No change to `packages/*`.

Revisit when any of these happens:

1. Demand: an issue or discussion from someone outside the project asking for React Native, or a contributor offering to maintain the native package.
2. A device check becomes possible: a CI job (or a machine here) with an iOS simulator or an Android emulator, so a native consumer app can be installed, built and rendered (hard rule 7).
3. `@monoline/tokens` is published for another reason. Tokens-only (option B) then becomes a real offer at no extra cost, and this ADR should be revisited to choose B or A.
4. React Native gains an invalid state in its accessibility API, or Monoline settles an error-message convention for Input, which removes the largest accessibility gap above.

## Consequences

- Nothing changes for consumers, the CLI, the registry or the gate.
- `docs/compatibility.md` can list React Native honestly (rows below): native devices unverified, the web render experimental.
- The two web inconsistencies (`0.55` vs `--opacity-disabled`, raw `10px` / `18px` in `.input-sm/-lg`) are noted for the owner of `02-buttons.css` and `03-form-fields.css`.
- If the answer becomes go, the work list is in option A: publish or bundle the tokens, a DOM-free contracts file, the focus ring and font values in `native.json`, `sm` targets, an error-text convention, device CI, then the other 9 components of the representative set.

### Rows for `docs/compatibility.md`

| Platform | Level | Command | Note |
|---|---|---|---|
| React Native, iOS | unverified | none | No Xcode or simulator here. The spike's components were never rendered on iOS. |
| React Native, Android | unverified | none | No Android SDK or emulator here. |
| React Native components under Jest (RNTL) | experimental | `cd examples/native-spike && npm test` (27 passed) | Spike only, not published, outside the gate. Host components are mocks, not native views. |
| react-native-web (Expo's web renderer) | experimental | `cd examples/native-spike && npm run build && npm run render` (30 of 30, outside the sandbox) | Vite alias, not Expo's own web build; Expo web itself unverified. |
| Tokens, `native.json` | experimental | `npm run tokens`, `npm run test:tokens`; read by the spike's `theme.tsx` | Generated and consumed by relative import; `@monoline/tokens` is private, so not installable from a tarball; 12 tokens omitted. |

## Dependencies (spike only, `examples/native-spike/package.json`, pinned)

| Package | Version | Reason |
|---|---|---|
| `react-native` | 0.89.0 | The primitives under test (`Pressable`, `TextInput`, `Text`, `View`, `Animated`, `AccessibilityInfo`) and their types. Nothing else provides them. |
| `react` | 19.3.1 | React Native 0.89's peer (`^19.3.0`); the repo's version. |
| `@types/react`, `typescript` | 19.3.0, 5.9.3 | The repo's versions; React Native's types need `@types/react`. |
| `jest` | 29.7.0 | The test runner RNTL needs. 29, not 30: the React Native 0.89 preset depends on `babel-jest` and `jest-environment-node` `^29.7.0`. |
| `@react-native/jest-preset` | 0.89.0 | React Native 0.89 moved its Jest preset (native module mocks, Flow transform) out of `react-native` into this package. |
| `@react-native/babel-preset`, `@babel/core` | 0.89.0, 7.29.17 | Jest compiles React Native's Flow and ESM sources with Babel. The preset depends on Babel 7 (`^7.25.2`); Babel 8 is current. |
| `@testing-library/react-native` | 14.1.1 | React Native Testing Library, as decided for M4: role, name and state queries and `userEvent`. |
| `test-renderer` | 1.3.3 | RNTL 14's renderer peer (it replaced `react-test-renderer`). |
| `react-native-web`, `react-dom` | 0.21.4, 19.3.1 | The web render: React Native components as DOM in Chrome. |
| `vite`, `@vitejs/plugin-react` | 7.3.8, 5.2.0 | The web build; the versions `examples/styling-poc` pins. Smaller than Expo's web target (see above). |

`axe-core` (4.14.0) is read from the repo root's `node_modules`, where `@monoline/react`'s tests already install it; the spike does not depend on it.

## Action items

1. [ ] Independent challenge of this record, then set Status (M4 lead).
2. [ ] Add the rows above to `docs/compatibility.md` (owner of that file).
3. [ ] Decisions README row, CHANGELOG line, `examples/README.md` paragraph for `native-spike` (lead).
4. [ ] Web inconsistencies: `.btn:disabled` opacity vs `--opacity-disabled`; raw `10px` / `18px` in `.input-sm` / `.input-lg` (owner of those stylesheets).
