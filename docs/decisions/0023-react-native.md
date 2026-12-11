# 0023: React Native: defer `@monoline/native`; the spike stays in `examples/`

Status: proposed (M4, 2026-12-10; revised 2026-12-11 after an independent review). Recommends **defer**, with an owner, a review point and a sunset (see "Decision"). Nothing is published and nothing under `packages/*` changes.

## Context

- M4 asks for a time-boxed spike, not a product: a separate `@monoline/native` that shares tokens and TypeScript contracts with the web, never DOM components; Button, Input and Switch with React Native Testing Library; then a go / no-go ADR on cost, demand and maintenance ([MISSION.md](../MISSION.md) M4).
- What exists for React Native today: `packages/tokens/dist/native.json`, generated from `packages/tokens/src/tokens.ts` ([ADR 0014](0014-token-source-of-truth.md)). It holds 28 colours for each of the 3 × 8 theme and accent pairs, and 50 unthemed values: type sizes, weights, leading, spacing, radii, opacity, durations and ease, layout widths, breakpoints, z-index, control heights. 12 tokens are left out (`$omitted`): fonts, `--focus-ring`, `--hatch`, display and heading sizes, `--measure`, shadows. `@monoline/tokens` is `private`, so none of it is installable by an app today.
- [ADR 0015](0015-styling-approach.md) found that React Native reach comes from the token values, not the styling layer. This ADR tests the next step: components.
- The spike is [`examples/native-spike`](../../examples/native-spike) (package name `@monoline/native`, `private`, own lockfile, not a workspace), on the pattern of `examples/styling-poc`. It is in the root Biome lint and format check (`npm run lint`, which CI runs), because the root `biome.json` covers `.` and the spike's `biome.jsonc` extends it. It is not in the root typecheck, tests or build, nor in CI's example jobs.
- No Xcode, iOS simulator, Android SDK or emulator exists here. Everything about iOS and Android devices below is **unverified**. What was run: the component code under React Native's own Jest preset, and the same code in headless Chrome through react-native-web.
- Skills used: `agentic-council:pathfinder-platform-audit` (the HIG, Material and web checklist behind "Platform audit" below), `engineering:architecture` (this record's format).

Claims below carry `verified: <command>` when a command backs them, or `unverified`.

## What the spike built

| Piece | How | Lines (src) | Web counterpart (tsx + its CSS rules) |
|---|---|---|---|
| `ThemeProvider`, `useTheme`, `useReducedMotion` | Context over `native.json`, imported by relative path; `theme` and `accent` props | 62 | `theme-provider.tsx` (writes `data-*` on `<html>`; CSS does the rest) |
| Button | `Pressable`, `role="button"`, `aria-disabled`, `aria-busy`; 4 variants × 3 sizes; loading spinner hidden from assistive tech; hover via `onHoverIn/Out`; pressed scale; focus ring as `outline*` styles | 114 | 62 + 18 CSS rules |
| Input | `TextInput`; 3 sizes; `invalid` (danger border and `aria-invalid`), `disabled`; `value` / `defaultValue` / `onValueChange` | 72 | 30 + 7 CSS rules (plus Field for the label) |
| Switch | `Pressable` track (`role="switch"`, `aria-checked`), 36 × 20 like the web, `hitSlop` for a 48 × 48 target; `checked` / `defaultChecked` / `onCheckedChange`; thumb animated with `Animated` at `--base` and `--ease`, instant under reduced motion | 133 | 152 + 4 CSS rules |
| Contracts | `ButtonVariant`, `Size`, `ThemeName`, `Accent`, copied (see "Contracts") | 12 | |

Per component the native file is about the size of the web TSX plus its CSS, because styles are code: 114 vs 62 + 18 rules for Button, 72 vs 30 + 7 for Input. Switch is smaller (133 vs 152) because the web one carries a hidden form checkbox that React Native has no use for.

The native components use React Native's `role` and `aria-*` props (`aria-label`, `aria-checked`, `aria-busy`, `aria-disabled`), so the accessibility props keep the web names. react-native-web turns them into the same DOM attributes the web components render (verified: `npm run render`). React Native is documented to map them to `accessibilityRole` / `accessibilityState` / `accessibilityLabel` on iOS and Android; that mapping was only seen through the Jest mocks, which keep the props as given (unverified on a device).

## Evidence

All run from `examples/native-spike` unless stated; first on 2026-12-10, re-run on 2026-12-11 after the review fixes.

| Check | Command | Result |
|---|---|---|
| Install | `npm install --cache "$TMPDIR/npm-cache"` | 588 packages, `du -sh node_modules` 262 MB (react-native 33 MB, `@react-native/*` 21 MB, react-native-web 5 MB); 44 s (2026-12-10) |
| Licences | a script over `package-lock.json` and each `package.json` (2026-12-11) | 588 packages: 523 MIT (one, `exit@0.1.2` via Jest, declares it only in the deprecated `licenses` array and ships `LICENSE-MIT`), 31 ISC, 19 BSD-3-Clause, 5 Apache-2.0, 4 BSD-2-Clause, 2 MIT OR CC0-1.0, and one each of MIT OR Apache-2.0, BlueOak-1.0.0, 0BSD, CC-BY-4.0 (`caniuse-lite`, browser data). All dev dependencies; nothing ships |
| Types | `npm run typecheck` (src without the DOM lib; web entry; scripts) | passes, about 5 s |
| Tests | `npm test` (Jest 29, `@react-native/jest-preset`, RNTL 14) | 28 passed in 3 suites (Button 12, Input 9, Switch 7); 1.9 to 5.3 s wall over 6 runs |
| Tests can fail | 3 deliberate breaks (solid colour, switch toggle, input change and invalid border) | 7 tests failed; reverted. The spinner test and the `aria-invalid` test also fail without their fixes |
| Web build | `npm run build` (Vite 7, `react-native` → `react-native-web`) | 462.68 KB JS, 139.69 KB gzip (React DOM, react-native-web and the demo) |
| Web render | `npm run render` (headless Chrome via `scripts/lib/cdp.ts`, outside the sandbox) | 32 of 32: 8 buttons with `role=button`, `aria-busy` and `aria-disabled` set; sm / lg heights 36 / 56 px from `--control-*`; `<input aria-label>`; invalid input has `aria-invalid="true"`, the valid one none; disabled input read-only; `role=switch` with `aria-checked`, named by its label; `hitSlop` ignored on the web (below); 8 colour checks each in warm and dark equal to the `native.json` values; click toggles a switch; Tab gives the solid button a 2 px solid accent outline at 3 px; theme switched through `ThemeProvider`; axe-core 4.14 WCAG 2.2 AA: no violations in either theme; no console errors or warnings |
| Root gate | repo root: `npm run lint`, `npm run check`, `npm run build` | 2026-12-10: lint 883 files, no findings; check exit 0, 169 test files, 1,758 tests passed (1 todo); build exit 0. 2026-12-11: `npm run lint` re-run (see the report). Nothing at the root changed |

axe on the web render found one real bug that the Jest run could not: `ActivityIndicator` renders as an unnamed `progressbar` (`aria-progressbar-name`). The web Button hides its spinner, so the native one now has `aria-hidden` too. React Native's Jest preset mocks `ActivityIndicator` without its role, so the test checks the prop on the mocked element instead of the role.

The review found a second: `invalid` was colour only. Input now sets `aria-invalid` when invalid, as the web Input does through `invalidAttrs`. React Native 0.89's `TextInput` types do not declare `aria-invalid` (verified: `grep -rc aria-invalid node_modules/react-native/types_generated` finds none), so it goes in as a spread marked `// spike:`. react-native-web renders it (verified: `npm run render`); on iOS and Android it has no effect (see "DESIGN.md rules").

### Contracts: a type-only import does not work

`import type {ButtonProps} from '../../../packages/react/src/components/button/button'`, with the spike's `lib: ["ES2023"]` (no DOM), fails in two ways (`npx tsc --noEmit -p .`):

1. It compiles 9 files of `packages/react/src` (button, input, field, label, `utils/slot`, `utils/overlay`, `utils/cx`, two `index.ts`), and their `@types/react` is the root's copy, not the spike's. Every JSX element then fails: `TS2322 ... Types of property 'style' are incompatible ... csstype/index").Property.ColumnRuleStyle`.
2. With `paths` forcing one `@types/react`, the same 9 files need the DOM lib: `TS2584 Cannot find name 'document'` (`utils/overlay.ts`), `TS2812 Property 'closest' does not exist on type 'HTMLElement'` (`label.tsx`).

So the unions are copied in `src/contracts.ts`, each marked `// spike: copied from <path>`. The web prop types extend `ButtonHTMLAttributes` and friends, so even a clean import would bring DOM prop names; only the unions are worth sharing.

What would have to move for "go": a DOM-free `packages/react/src/contracts.ts` (or a `contracts` export of `@monoline/tokens`) holding `ButtonVariant`, `ControlSize` (`'sm' | 'md' | 'lg'`), `Theme`, `Accent` and the `Name` shape, about 15 lines; `button.tsx`, `input.tsx`, `switch.tsx` and `theme-provider.tsx` import their unions from it (4 one-line edits); `@monoline/native` imports it by type through the package, not a relative path. `npm run check:variants` reads the unions from the component types, so it would need to follow the import (not measured).

Drift between `src/contracts.ts` and its web sources (`button.tsx`, `input.tsx`, `theme-provider.tsx`) is caught in neither direction. Only `ThemeName` and `Accent` are checked, one way, against `native.json`: `theme.tsx` indexes `native.colors[theme][accent]`, so a copied value that `native.json` lacks fails `tsc`, and a new accent in `tokens.ts` that the copy lacks does not.

### Platform audit (`pathfinder-platform-audit`)

| Platform | Finding | Level |
|---|---|---|
| iOS (HIG), Android (Material 3) | Touch targets: HIG asks 44 pt, Material 48 dp. Button heights are `md` 48 and `lg` 56 (verified as style values: `npm test`; as px on the web: `npm run render`), which would pass both; on a device: unverified. Button `sm` (36) and Input `sm` (36) fall short of both. Fix for "go": `hitSlop` on `sm`, or no `sm` on touch. | fail (sm) |
| iOS, Android | Switch: `hitSlop` of 14 vertical and 6 horizontal around the 36 × 20 track. Prop verified (`npm test`); effective 48 × 48 target unverified. react-native-web ignores `hitSlop` (its `Pressable` and `View` never read it): a point 10 px above the switch misses it, and the web hit area is the Pressable's own box, 120 × 20 with the label (verified: `npm run render`). | warn |
| iOS, Android | Dynamic Type / font scale: `allowFontScaling` defaults to `true` (verified: its `@default` in `node_modules/react-native/types_generated/Libraries/Text/TextProps.d.ts`), so text should scale, but control heights are fixed `--control-*`, so large text would clip. Needs `minHeight` instead of `height`. Scaling and clipping on a device: unverified. | warn |
| iOS, Android | The switch is drawn square in Monoline's style, not the platform switch. The role and state are the platform's (`role="switch"`, `aria-checked`), so VoiceOver and TalkBack should announce it as a switch: unverified. | warn |
| Web (react-native-web) | Roles, names, states including `aria-invalid`, focus ring, axe WCAG 2.2 AA: verified above (`npm run render`). | pass |
| App stores | No permissions, private APIs or purchases involved. | none |

### DESIGN.md rules that do not map to React Native

| Rule | On the web | In React Native |
|---|---|---|
| Monospace type (DM Mono, Space Mono) | web fonts in CSS | Fonts must be bundled into the app (`expo-font` or native assets). The spike uses `Menlo` (iOS), `monospace` (Android), `ui-monospace, monospace` (web); DM Mono is not shown anywhere. `--font-*` are omitted from `native.json`. |
| Focus ring (`--focus-ring`, 2 px accent, 3 px outside) | `:focus-visible` | `outlineWidth`, `outlineStyle`, `outlineColor` and `outlineOffset` are in React Native 0.89's style types (verified: `grep -n outline node_modules/react-native/types_generated/Libraries/StyleSheet/StyleSheetTypes.d.ts`); that they arrived in 0.77 is unverified. react-native-web draws them (verified: `npm run render`); on a device: unverified. The spike hard-codes 2 and 3 because `--focus-ring` is a shorthand and omitted; "go" needs `focus-ring-width` and `focus-ring-offset` numbers in `native.json`. `onFocus` also fires on a mouse click on the web, so the ring shows on click (no `:focus-visible`). On phones focus only matters with a hardware keyboard or switch access: unverified. |
| Hover | `:hover` | `onHoverIn` / `onHoverOut`: web and pointer devices (iPad, desktop) only. |
| `prefers-reduced-motion` | one rule in `base.css` | `AccessibilityInfo.isReduceMotionEnabled()` and its change event, per animated component (`useReducedMotion` in `theme.tsx`). Each animation has to opt in; nothing global stops a new one. |
| `color-mix()`, `var()` chains | resolved by the browser | Resolved at build time into `native.json` (`--rule`, `--wash`, `--ink-*` arrive as `rgba()`), so they work. `--hatch` (a gradient) has no equivalent. |
| `aria-invalid` | on the input | React Native's accessibility API has no invalid state: `AccessibilityState` has `disabled`, `selected`, `checked`, `busy` and `expanded`, and no type in `types_generated` declares `aria-invalid` (verified: `grep` as above). The spike sets `aria-invalid` anyway, for react-native-web; on a device the danger border is the only signal, which breaks "colour is never the only signal" unless an error text sits next to it. "Go" needs a convention (an error `Text` the Input points to, `accessibilityHint`), not a prop. |
| `<label for>` | Field labels the input | No label element. Input and Switch take `aria-label` (required by their types unless Switch has a visible `label`). This is stricter than the web types, which do not require a name for these three. |
| `forced-colors`, `prefers-contrast: more` | `utilities.css` | No mapping. iOS "Increase Contrast" and Android "High contrast text" would need their own token set. |
| Font, corner and density options (`options.css`) | `data-font`, `data-radius`, `data-density` | Not in `native.json` (ADR 0014 action 5). The spike reads `--radius: 0` only. |
| Variant check ([ADR 0020](0020-variant-check.md)) | a script reads CSS selectors | Not needed: styles are a `Record<ButtonVariant, …>`, so a variant without styles fails `tsc`. |

Two small web inconsistencies the spike surfaced (no change made): `packages/css/src/components/02-buttons.css:4`, `.btn:disabled`, uses `opacity: 0.55` while the token `--opacity-disabled` is 0.5 (the spike uses the token), and `packages/css/src/components/03-form-fields.css:12-13`, `.input-sm` / `.input-lg`, pad with raw `10px` / `18px`, which are not tokens (the spike uses `--s3` / `--s4`).

### Demand

| Source | Command | Result |
|---|---|---|
| ROADMAP | `docs/ROADMAP.md` line 19 | "Used by anyone: no evidence" |
| GitHub issues | `gh issue list` | could not run: the sandbox denies `~/.config/gh`. The public API instead (`GET /repos/dasariprashant0/monoline/issues?state=all`): 46 items, all pull requests from the project itself, 0 issues |
| npm, `@monoline/react` | `api.npmjs.org/downloads/point/last-year/@monoline/react` | 366 downloads, all since it was first published on 2026-11-16 (0.4.0). `@monoline/css`: 275 |

No one has asked for React Native. The download counts are of the web packages in their first month and say nothing about native demand.

## Options considered

### A. Go: publish `@monoline/native`

| Dimension | Assessment |
|---|---|
| Cost to reach the M4 bar | The 3 components exist. The representative set (decision 7 of the M4 rules) is 12; Select, Dialog, DropdownMenu, Tooltip, Toast, Tabs and Slider have no React Native primitive and would be built from `Modal`, `Pressable` and gesture code, each a new implementation. |
| Package changes | Publish `@monoline/tokens` (its `exports` already has `./native.json`) or copy `native.json` into `@monoline/native` at build; a DOM-free `contracts.ts` (above); `native.json` gains the focus ring numbers, fonts and options. Relative imports outside the app root would also need Metro `watchFolders`. |
| Compatibility claim | Hard rule 7 needs a consumer app that installs, builds and renders. That means a macOS CI runner with Xcode and an iOS simulator, and an Android emulator job. Neither exists. Without them iOS and Android stay unverified, so the package could only be "experimental". |
| Maintenance | A second implementation of every component; two test stacks (Vitest + axe for the web, Jest + RNTL here). React Native ships a minor about every two months: 0.82.0 on 2025-10-08 to 0.89.0 on 2026-12-09, 7 minors in 14 months. Expo ships an SDK about every three: 54.0.0 on 2025-09-10 to 59.0.0 on 2026-12-09, while its `latest` tag is still 58.1.2 (verified: `npm view react-native time --json`, `npm view expo time --json`, `npm view expo dist-tags.latest`). In this spike alone, 0.89 moved the Jest preset out of `react-native` into `@react-native/jest-preset`, which still requires Jest 29 while Jest 30 is current (`latest` 30.5.2), and RNTL 14 replaced `react-test-renderer` with a `test-renderer` peer. |

**Pros:** a real offer for React Native teams; the token pipeline already works for it; the accessibility props keep the web names.
**Cons:** doubles the component work with no evidence of a user; cannot be verified on a device here; ties releases to React Native's cadence.

### B. No-go on components; tokens are the offer; the spike is kept as evidence

No `@monoline/native` components. React Native teams get `native.json` through a published `@monoline/tokens` and build their own components on it. The spike stays in `examples/` as the record of what components would cost.

| Dimension | Assessment |
|---|---|
| Cost | Publishing `@monoline/tokens`, which [MISSION.md](../MISSION.md) M6 already plans ("`@monoline/tokens` ready to publish"). Nothing extra for React Native: `exports` already has `./native.json`. |
| Maintenance | `native.json` is generated and tested already (`npm run test:tokens`). The 12 omitted tokens and the focus ring numbers would be the first requests. |
| Compatibility claim | `native.json` is plain JSON; any React Native app can read it. Device rendering is the consumer's, so no device CI is needed. |

**Pros:** no second implementation; the tokens stay the shared contract; the offer is real once M6 publishes the package.
**Cons:** React Native teams still build every component; nothing in the kit shows them how beyond the spike.

Publishing `@monoline/tokens` now as the React Native offer is not taken: no one has asked for it, M6 already schedules the publish with the rest of the distribution work (subpaths, `npm pack` consumer installs), and publishing it alone now would add a fourth package to release before that work exists.

### C. Defer: the spike stays in `examples/` (recommended)

| Dimension | Assessment |
|---|---|
| Cost | Almost none to the gate: not a workspace, not in typecheck, tests, build or CI's example jobs. It is in the root Biome lint and format check, so a root Biome change can fail CI on spike files, and whoever makes that change fixes them. 262 MB installed only when someone runs it. |
| Maintenance | None promised beyond lint. Like `examples/styling-poc`, it is evidence, re-run on demand, not kept in step with the kit. |
| What it keeps | A working answer to "what would native cost" for 3 components, the web render check, and the list of gaps above. |

**Pros:** keeps the evidence at almost no running cost; no claim the project cannot back; lint catches the cheapest kind of rot.
**Cons:** it will drift with React Native versions and with its cross-boundary imports (see "Consequences"); re-running it later may first need dependency updates.

## Trade-off analysis

The spike shows that the technical side is sound: the tokens carry over without hand-copying, the accessibility props keep their web names, the components pass their tests and render with the token colours and no axe violations on the web. The costs that decide it are not technical: every component would be built twice, and there is no device to prove the native rendering on, so "supported" is out of reach under hard rule 7. Against those costs there is no demand at all. Go would spend the most effort where there is the least evidence. B is where the project is heading anyway once M6 publishes the tokens; choosing it now would only close the question before M6 gives React Native users anything to install. Defer keeps the evidence, makes no claim, and lets M6 settle it.

### Expo's web target or a Vite alias

The web render uses Vite with one alias (`react-native` → `react-native-web`) and two defines: `__DEV__`, and `global`, which react-native-web's `Animated` reads (the first render failed with `ReferenceError: global is not defined` until it was added). Expo's web target provides the same things. Installing `expo@58.1.2` with `react-native@0.88`, `react-native-web` and `react-dom` in an empty folder (the Expo SDK pairing of the day) took 518 packages and 353 MB, before any test tooling (measured once on 2026-12-10 with `npm install` and `du -sh node_modules`; a re-run on 2026-12-11 was not permitted, so the figure is not re-verified). The whole spike, Jest and RNTL included, is 588 packages and 262 MB. The alias is smaller and uses the Vite the repo already pins, so the spike uses it. Expo's own web build was not run, so "Expo web" is unverified as such; what is verified is react-native-web, which Expo's web target also uses.

## Decision

Defer. `examples/native-spike` stays as it is: private, outside the workspaces, typecheck, tests, build and CI's example jobs, inside the root Biome lint. `native.json` stays a generated output of the private `@monoline/tokens`. No change to `packages/*`.

- **Owner:** the project owner.
- **Review point:** at each milestone close and at M6, the lead checks triggers 1 to 4 and records the result in `docs/ROADMAP.md`.
- **Sunset:** if no trigger fires by the 1.0 release, the status becomes no-go and the spike moves to `docs/archive/` or is deleted.

Revisit when any of these happens:

1. Demand: an issue or discussion from someone outside the project asking for React Native, or a contributor offering to maintain the native package.
2. A device check becomes possible: a CI job (or a machine here) with an iOS simulator or an Android emulator, so a native consumer app can be installed, built and rendered (hard rule 7).
3. `@monoline/tokens` is published. This is scheduled work (M6), not an outside event: unless trigger 1 or 2 fires first, the practical outcome at M6 is option B.
4. React Native gains an invalid state in its accessibility API, or Monoline settles an error-message convention for Input, which removes the largest accessibility gap above.

## Consequences

- Nothing changes for consumers, the CLI, the registry or the gate, except that the spike's files are linted: a root Biome change can fail CI on them, and whoever makes the change fixes them.
- Cross-boundary imports that nothing in the gate checks:
  - `src/theme.tsx:3` and `scripts/render.ts:9` (and the tests `src/button.test.tsx:5`, `src/input.test.tsx:5`) read `packages/tokens/dist/native.json`;
  - `scripts/render.ts:6` imports `scripts/lib/cdp.ts`;
  - `scripts/render.ts:132` reads the root's `node_modules/axe-core/axe.min.js`;
  - `tsconfig.scripts.json` extends the root `tsconfig.scripts.json`.

  They are expected to rot. A revisit starts by re-running the README steps and diffing `src/contracts.ts` against its web sources (`button.tsx`, `input.tsx`, `theme-provider.tsx`), since drift is caught in neither direction.
- `docs/compatibility.md` lists React Native honestly (rows below).
- The two web inconsistencies are recorded in `docs/ROADMAP.md` by the lead (rows in "Action items").
- If the answer becomes go, the work list is in option A: publish or bundle the tokens, a DOM-free contracts file, the focus ring and font values in `native.json`, `sm` targets, an error-text convention, device CI, then the other 9 components of the representative set.

### Rows for `docs/compatibility.md`

No consumer can use the spike, so the rows say what an app can install today:

| Platform | Level | Note |
|---|---|---|
| React Native | unsupported | no `@monoline/native` package (ADR 0023) |
| Expo | unsupported | no `@monoline/native` package (ADR 0023) |
| iOS | unverified | no Xcode or simulator here; the spike was never rendered on iOS |
| Android | unverified | no Android SDK or emulator here |
| Tokens, `native.json` | unsupported until `@monoline/tokens` is published (M6) | generated by `npm run tokens`, tested by `npm run test:tokens`; 12 tokens omitted |

The spike's own results stay here, not in the compatibility table: React Native components under Jest and RNTL, 28 passed (`npm test`); react-native-web in Chrome through a Vite alias (not Expo's web build), 32 of 32 (`npm run build && npm run render`, outside the sandbox).

## Dependencies (spike only, `examples/native-spike/package.json`, pinned)

| Package | Version | Reason |
|---|---|---|
| `react-native` | 0.89.0 | The primitives under test (`Pressable`, `TextInput`, `Text`, `View`, `Animated`, `AccessibilityInfo`) and their types. Nothing else provides them. |
| `react` | 19.3.1 | React Native 0.89's peer (`^19.3.0`); the repo's version. |
| `@types/react`, `typescript` | 19.3.0, 5.9.3 | The repo's versions; React Native's types need `@types/react`. |
| `jest` | 29.7.0 | The test runner RNTL needs. 29, not 30: the React Native 0.89 preset depends on `babel-jest` and `jest-environment-node` `^29.7.0`. |
| `@react-native/jest-preset` | 0.89.0 | React Native 0.89 moved its Jest preset (native module mocks, Flow transform) out of `react-native` into this package. |
| `@react-native/babel-preset`, `@babel/core` | 0.89.0, 7.29.17 | Jest compiles React Native's Flow and ESM sources with Babel. The preset depends on Babel 7 (`^7.25.2`); Babel 8 is current (`npm view @babel/core dist-tags.latest`: 8.1.5). |
| `@testing-library/react-native` | 14.1.1 | React Native Testing Library, as decided for M4: role, name and state queries and `userEvent`. |
| `test-renderer` | 1.3.3 | RNTL 14's renderer peer (it replaced `react-test-renderer`). |
| `react-native-web`, `react-dom` | 0.21.4, 19.3.1 | The web render: React Native components as DOM in Chrome. |
| `vite`, `@vitejs/plugin-react` | 7.3.8, 5.2.0 | The web build; the versions `examples/styling-poc` pins. Smaller than Expo's web target (see above). |

`axe-core` (4.14.0) is read from the repo root's `node_modules`, where `@monoline/react`'s tests already install it; the spike does not depend on it.

## Action items

1. [ ] Independent challenge of this record, then set Status (M4 lead). The first review (2026-12-11) asked for the changes in this revision.
2. [ ] Add the rows above to `docs/compatibility.md` (the lead records it in ROADMAP).
3. [ ] Decisions README row, CHANGELOG line, `examples/README.md` paragraph for `native-spike` (lead).
4. [ ] Web inconsistencies: `02-buttons.css:4` opacity 0.55 vs `--opacity-disabled`; raw `10px` / `18px` in `03-form-fields.css:12-13` (the lead records it in ROADMAP).
5. [ ] At each milestone close and at M6, check triggers 1 to 4 and record the result in `docs/ROADMAP.md` (lead); at 1.0 with no trigger fired, set this record to no-go.
