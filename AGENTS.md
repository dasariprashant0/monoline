# AGENTS.md: how to work in Monoline

Read this first. It is written for AI agents and human contributors alike. If a rule here conflicts with a habit from another library, this file wins.

## What this repo is

Monoline is an open-source UI kit with two layers:

| Layer | Package | What |
|---|---|---|
| Core | `packages/css` → `@monoline/css` | Plain CSS: tokens, 3 themes, 8 accents, look options (font, corners, density), base, one stylesheet per component. Built files are wrapped in cascade layers ([ADR 0003](docs/decisions/0003-css-cascade-layers.md)). Works with any framework or none. |
| CLI | `packages/cli` → `monoline` | `npx monoline add <component>` copies a component and its CSS from `registry/` into a project. No dependencies. TypeScript, built to `dist/` with tsc. |
| React | `packages/react` → `@monoline/react` | Accessible, typed React components that render the core's classes. Modals use native `<dialog>`, popovers and menus use one own floating layer ([ADR 0001](docs/decisions/0001-native-dialog-and-own-floating-layer.md)); roving focus is Monoline's own ([ADR 0017](docs/decisions/0017-roving-focus.md)). Only NavigationMenu, Slider, Toast and DirectionProvider still come from Radix (`radix-ui`), [ADR 0021](docs/decisions/0021-remaining-radix-components.md). |
| MCP | `packages/mcp` → `@monoline/mcp` | MCP server over stdio that answers questions from the registry. No dependencies. TypeScript, built to `dist/` with tsc. |
| Tokens | `packages/tokens` → `@monoline/tokens` | The token source, `src/tokens.ts` ([ADR 0014](docs/decisions/0014-token-source-of-truth.md)). Generates the core's token CSS (`packages/css/src/tokens.css`, `accents.css`, `options.css`) and `dist/` (JSON, CSS, `.d.ts`, Figma variables, React Native values). Private, not published yet. |
| VS Code | `packages/vscode` | Snippets generated from `registry/`. Not a workspace (no `package.json`), not published. |
| Docs | `apps/docs` | The documentation site. Discovers components automatically. |
| Registry | `registry/`, `llms.txt`, `llms-full.txt` | Generated, machine-readable component list and source for AI tools. |
| Decisions | `docs/decisions/` | Short ADRs. Read the one that covers your area before changing it. |
| Plans | `docs/MISSION.md`, `docs/ROADMAP.md`, `docs/audit/` | The current milestones, the living roadmap, and the per-area audit they start from. Old plans are in `docs/archive/`. |

Look and feel: monospace type, square edges, thin rules, one accent. Rules and token list: `DESIGN.md`. Comparable libraries for scope and API shape: shadcn/ui, Radix, Mantine, Chakra, Ant Design, daisyUI, Headless UI, Base UI, HeroUI, Magic UI. Take their component coverage and prop conventions; keep Monoline's look.

## Commands (run from the repo root)

```bash
npm install --cache "$TMPDIR/npm-cache"   # once
npm run dev                               # docs site on :5180, live components and CSS
npm test                                  # vitest + axe for every component
npm run typecheck                         # tsc for react + docs
npm run lint                              # Biome: lint and format check for JS/TS (about 0.5 s)
npm run lint:fix                          # Biome: apply formatting and safe lint fixes
npm run check                             # lint, css lint (contrast, raw colours, motion), doc comments, 'use client', variants, registry, typecheck, script typecheck, tests
npm run typecheck:scripts                 # tsc over every .ts script (tsconfig.scripts.json)
npm run build                             # css dist, react dist, docs site, cli and mcp dist
npm run size                              # gzip budgets for JS and CSS; run after build
npm run typecheck:examples                # examples and the consumer type check, against dist; run after build
npm run test:docs -w docs                 # docs scripts tests
npm run registry                          # regenerate registry/ and llms*.txt
npm run tokens                            # regenerate the token CSS and packages/tokens/dist from packages/tokens/src/tokens.ts
npm run test:tokens                       # tokens generator tests
npm run test:vscode                       # snippet generator tests
```

The other root scripts (`test:cli`, `test:mcp`, `e2e`, `ax`, `install-smoke` and more) are listed in `package.json`.

Formatting and lint are Biome ([ADR 0011](docs/decisions/0011-biome-lint-and-format.md), config in `biome.jsonc`). Run `npm run lint:fix` before committing; it formats and applies safe fixes. Silence a finding only with `// biome-ignore <rule>: <reason>` on the line before it. Formatting-only commits are listed in `.git-blame-ignore-revs`.

Scripts are TypeScript that Node runs directly (type stripping, Node 22.18 or later; `.nvmrc` says 22). Write erasable syntax only (no `enum`, `namespace` or parameter properties), end relative imports in `.ts`, and keep them passing `npm run typecheck:scripts` ([ADR 0010](docs/decisions/0010-typescript-scripts-and-one-build-ci.md)). The CLI and MCP packages are built with `tsc` instead, because Node does not strip types under `node_modules` ([ADR 0008](docs/decisions/0008-cli-mcp-typescript-and-pinned-registry.md)).

### Sandbox

Agents often run in a sandbox (macOS Seatbelt in Claude Code). Most commands, `npm run build` included, work inside it. These do not:

- `e2e`, `ax` and `test:css-browser` launch Chrome, which the sandbox blocks. Run them outside it.
- `install-smoke` builds an Astro starter, which writes `~/Library/Preferences/astro`, and opens each starter in headless Chrome; `install-smoke:desktop` downloads Electron and runs the Electron and Tauri apps. Run both outside the sandbox.
- `npx skills find` and other skills.sh calls return nothing unless `NODE_USE_ENV_PROXY=1` is set.
- Pass `--cache "$TMPDIR/npm-cache"` to `npm install`; the default cache is outside the writable folders.

## Where things live

```
packages/tokens/src/tokens.ts             the token source: every token, theme, accent and option (ADR 0014)
packages/css/src/tokens.css, accents.css, options.css   GENERATED from packages/tokens/src/tokens.ts, committed
packages/css/src/base.css, utilities.css
packages/css/src/components/NN-name.css   legacy numbered files (keep order) and <name>.css for new ones
packages/css/js/monoline.js               optional vanilla behaviours for CSS-only users
packages/react/src/components/<name>/     one folder per component (see recipe)
packages/react/src/hooks/<name>/          one folder per hook, same shape
packages/react/src/index.ts               GENERATED, gitignored
apps/docs/                                docs site
registry/, llms.txt, llms-full.txt        GENERATED, committed (see "Generated files")
packages/tokens/dist/                     GENERATED, committed
packages/vscode/snippets/                 GENERATED, committed
```

## The component standard

Every component follows these rules, so a stranger or an agent can use and extend one without reading its internals. Reference implementation: `packages/react/src/components/button/`. Copy its shape.

"Today" lines count the code that does not follow a rule yet (counted 2026-11-26 over the 143 non-test source files in 136 component folders). New code follows the rule; existing code is fixed by the task that owns its folder, not in passing.

### Files (the recipe)

```
packages/react/src/components/<name>/
  <name>.tsx        the component(s)
  <name>.test.tsx   behaviour tests + one axe test
  <name>.demo.tsx   live examples:  export const demos: Demo[] = [{title, description?, render}]
  meta.json         name, title, category, description, status, primitive?, uses?[], related?[], css[], a11y[], keywords[]
  index.ts          export {X} and its Props type; nothing else
packages/css/src/components/<name>.css   styles, tokens only
```

`meta.json` is validated by `npm run registry`. `name` equals the folder. `css` lists the stylesheets (in `packages/css/src/components/`) the component needs. `uses` names the Monoline components it is built from and `related` names others worth seeing; both feed the registry's related list. Every component folder has all five files except `direction-provider`, which has no test yet.

### Props and variants

- Each exported part has its own exported `<Part>Props` type (`ButtonProps`, `DialogContentProps`), exported from `index.ts` beside the part. It extends the root element's HTML attributes, and the component spreads the remaining props onto that element.
- Variants are string unions: `variant`, `size` (`sm | md | lg`), `tone`. Defaults are the most common use, set by destructuring (`{size = 'md'}`) so the docs and the registry can read them. Boolean props are `isX`-free and positive: `disabled`, `loading`, `invalid`, `required`.
- A union value reaches CSS in one of the forms `npm run check` reads ([ADR 0020](docs/decisions/0020-variant-check.md)): a modifier class (`` `btn-${variant}` ``), a `data-*` attribute (`data-tone={tone}`, or `setAttribute('data-<prop>', ...)`), or a class per value (`variant === 'block' && 'skeleton-block'`). Every value except the default needs its selector in a stylesheet the component's `meta.json` `css` lists. Keep `variant`, `size` and `tone` out of lookup tables; the check fails on them. A union prop that is behaviour, not style, goes in the check's `BEHAVIOUR` list with its reason. Today: 153 values of 46 props, 0 misses, 1 listed false positive, 13 behaviour props.
- Add props, never change or remove one. A new prop is optional, written `foo?: T | undefined` so consumers with `exactOptionalPropertyTypes` can forward their own optional props ([ADR 0009](docs/decisions/0009-exact-optional-property-types.md)). Changing or removing a prop takes an ADR, a deprecation path and a CHANGELOG note. A prop that type-checks but does nothing useful gets `@deprecated` in its doc comment, naming the version that removes it (`@deprecated Does nothing; removed in 1.0.`). Today: 2 (Switch `asChild`, SelectContent `position`), both waiting on their folder's owner.
- Named exports only, no default exports. No barrel imports across components: import from `../other-component`. Today: 0 default exports.

### Handlers

- A callback for a state change is `on<State>Change(next)`, new value first. A callback for a user action is `on<Action>` (`onRemove`, `onClear`, `onMarkAllRead`, `onComplete`).
- A control the component always renders (a "Clear all" button, a remove button on every item) takes its handler as a **required** prop. If the handler is missing at runtime (a JavaScript caller, a cast), the component does not render that control, so nothing on screen is inert: guard it with `typeof onClear === 'function' && ...` (`tsc` rejects a bare `onClear && ...` on a required function unless the branch uses it). A control that renders only when its handler is passed keeps the handler optional (Tag's remove button). Forwarding a consumer's DOM handler (`onClick?.(e)`) and notifying a state change the component already keeps (`onValueChange?.(v)`) stay optional. Today: 0 always-rendered controls with an optional handler ([ADR 0019](docs/decisions/0019-required-handlers-and-accessible-names.md) made 8 handlers in 6 components required); OverflowList still lists items without `onSelect` as menu items.

### Controlled and uncontrolled state

- Every piece of state the user changes comes as a triple: `x` (controlled), `defaultX` (uncontrolled start value), `onXChange(x)`. Implement it with `packages/react/src/hooks/use-controllable-state`.
- Controlled and uncontrolled pairs follow one pattern: `value` / `defaultValue` / `onValueChange(value)`; `open` / `defaultOpen` / `onOpenChange(open)`; `checked` / `defaultChecked` / `onCheckedChange(checked)`. Pass Radix's props through where a component wraps Radix.
- Other state keeps its own name in the same shape: `page` / `defaultPage` / `onPageChange`, `collapsed` / `defaultCollapsed` / `onCollapsedChange`. One concept has one name in every component.
- Today: `onValueChange` in 20 files, `onOpenChange` in 10, `onCheckedChange` in 1; 9 other triples follow the shape under their own name. 3 components report a change with no `x` / `defaultX` pair, and row selection has two names (`selectedIds` in DataGrid, `selection` in DataTable).

### Parts, `className` and `classNames`

- Compound components for anything with parts: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogTitle`... exported as named exports (not `Dialog.Trigger`), so they tree-shake and read plainly.
- Every exported part takes its own `className` and merges it onto its root element with `cx()`. Where a component has a wrapper around its input, `className` goes to the wrapper in `TagsInput`, `MultiSelect`, `Combobox` and `TreeSelect`, and to the input in `NumberInput` and `PasswordInput`.
- A component with internal parts it does not export may add an optional `classNames` object keyed by part name (`classNames?: {track?: string | undefined; thumb?: string | undefined} | undefined`), when a consumer needs to style one part. Keys are the CSS part names (`.slider-track` → `track`). It is additive: `className` still goes to the root. Today: no component has `classNames`; add one only on demand.

### Refs and polymorphism

- `forwardRef` to the root DOM element. Providers and other parts that render no element of their own (`Toaster`, `ThemeProvider`, `DirectionProvider`) are the exception; a component whose root is a portal (`Tour`, `Command`) forwards the ref to that root. Today: 137 of 143 files use `forwardRef`; the 6 without are providers and helpers.
- Polymorphism: `asChild` using Monoline's own `Slot` (`packages/react/src/utils/slot.tsx`) where a different element makes sense. No `as` prop. Today: `asChild` in 27 files, `as` in 0.

### State attributes

State is written on the element as an attribute, never as a class toggle consumers must guess. Pick the first that fits:

1. The native attribute, where the element has one: `disabled`, `required`, `open` on `<details>` and `<dialog>`.
2. The ARIA attribute, where ARIA defines the state: `aria-expanded`, `aria-selected`, `aria-checked`, `aria-pressed`, `aria-current`, `aria-invalid`, `aria-busy`.
3. `data-state` as well, on any part that opens or toggles, so CSS has one hook whatever the element: `open` / `closed`, `checked` / `unchecked` / `indeterminate`, Radix's `active` / `inactive` and `on` / `off`. A component-specific value (`selected`, `done`) only where none of these fits, named in the prop's doc comment.
4. `data-disabled` and `data-invalid` (empty string when true) mirror `disabled` and `invalid` on parts that are not form elements or that wrap one. `data-highlighted` marks the option that has virtual focus while DOM focus stays in an input (combobox, menu).

CSS styles these attributes (`[data-state="open"]`, `[aria-invalid="true"]`, `:disabled`). Replacing a component's internals (moving off Radix) keeps every attribute it rendered, unless an ADR names the difference. Today, in files: `data-state` set by hand in 14 (plus what the 3 Radix-backed components render), `open` 9, `aria-expanded` 12, `aria-selected` 11, `aria-current` 10, `aria-pressed` 7, `aria-checked` 1, `aria-invalid` 20, `data-disabled` 16, `data-invalid` 6, `data-highlighted` 3; state class toggles 0.

### Server and client boundaries

- A file that uses a client-only React API (state, effects, refs, context; the list is in `packages/react/scripts/check-use-client.ts`) starts with `'use client'`; `npm run check` fails otherwise. Other files stay without it so they render on the server. Today: 82 of 143 files have it.
- Read `window`, `document`, `localStorage` and `matchMedia` in effects and event handlers only; at module scope guard them with `typeof window !== 'undefined'`. Render output must be the same on the server and the client: ids come from `useId`. Today: 7 files read `window`, all in effects or handlers.
- A Server Component may import any export of `@monoline/react` and render it: a `'use client'` file is a client boundary. It may pass serializable props and JSX children; handlers (`onValueChange`) and render props need a client parent. Verified in the Next.js 15 App Router: a Server Component imports Card, Badge, Alert and Button from the package root and renders them (`npm run install-smoke -- --starter next`).

### Dependencies and platform features

- No runtime CSS-in-JS, no Tailwind, no icon libraries. Icons are inline SVG with `currentColor`, `aria-hidden`, passed as `children` or props. If a component needs a built-in glyph (chevron, check), write a 10-line inline SVG in that component's folder.
- Dependencies: React (peer) and `radix-ui`, nothing else. 5 files under `packages/react/src` still import `radix-ui`: navigation-menu, slider, toast, direction-provider and `utils/direction.ts` (list them with `grep -rl "from .radix-ui." packages/react/src`). Dialog, popovers, menus, tooltips and `Slot` are Monoline's own. A new dependency needs a reason in the PR and must be a peer or optional where possible.
- Newer platform features (anchor positioning, `until-found`, scroll-driven animation) are allowed only behind capability detection with the current code as fallback ([ADR 0004](docs/decisions/0004-baseline-policy-with-js-fallback.md)). Detection returns false on the server.
- Size is a budget: `npm run size` fails over it. Raise one only with a reason in the commit ([ADR 0002](docs/decisions/0002-per-module-build-and-size-budgets.md)).

### CSS rules

- Tokens only: no raw hex, px font size or spacing number. `npm run check` fails on raw colours. If a value is missing, add a token to `packages/tokens/src/tokens.ts` first (all three themes) and run `npm run tokens`; never edit the generated `tokens.css`, `accents.css` or `options.css`.
- Square edges (`--radius` is 0), thin `--rule` lines, no shadows except toast/popover layers, no gradients except `--hatch` (the `effects` category is exempt but must respect `prefers-reduced-motion`).
- Source files are unlayered; `packages/css/scripts/bundle.ts` adds the layers when it builds `dist/`. Do not write `@layer` in `src/`.
- Style Radix and native state through attributes: `[data-state="open"]`, `[aria-current]`, `[aria-invalid="true"]`, `:disabled`. Focus uses `:focus-visible` with the shared ring.
- A component's CSS lives in its own file, named after the component. Do not append to another file.
- Class names are plain and unprefixed (`.btn`, `.card`, `.dialog`). Variants are a second class (`.btn-solid`). Parts use a dash (`.card-header`). Keep them short and unsurprising.
- Every component works with CSS alone where the element is native (details, dialog, progress). Behaviour that needs JS goes in the React component; `monoline.js` only covers what existed.

### Accessibility is part of the definition of done

WCAG 2.2 AA. For each component, `meta.json` `a11y` lists the keyboard and screen reader behaviour, and the test file proves it:

- Native element first, then Radix, then ARIA. Never `div` + `onClick`.
- Every interactive part is reachable and operable by keyboard; Escape closes overlays; focus returns to the trigger; no keyboard trap.
- Every control has an accessible name (label, `aria-label`, `aria-labelledby`). An icon-only control, or any control with no visible text of its own, requires one in its props type, so a missing name fails `tsc`. Runtime behaviour does not change. Use DataGrid's shape:

  ```ts
  type Name =
    | {'aria-label': string; 'aria-labelledby'?: string | undefined}
    | {'aria-label'?: string | undefined; 'aria-labelledby': string};
  ```

  Declare it as a local `Name` type and write the props as `type XProps = XBase & Name` (an interface cannot extend a union). A test helper that takes `Partial<XProps>` must omit both name props, or `Partial` makes both optional. Today: 15 files require a name in the type, 11 in this shape and 4 with `aria-label` only; 6 components that can render with no visible text (checkbox and switch without `label`, radio items, the tab list, toggle groups, icon-only toggles) have no type-level requirement yet.
- Errors use `aria-invalid` and `aria-describedby`. Status changes use `role="status"` or `role="alert"` sparingly.
- Targets at least 24×24 CSS px; focus ring never hidden; colour is never the only signal.
- Motion respects `prefers-reduced-motion` (`base.css` has one global `prefers-reduced-motion` rule and `npm run check` fails if a stylesheet re-enables motion with `!important`).
- One `axe` test per component (`expect(await axe(container)).toHaveNoViolations()`), plus interaction tests with `@testing-library/user-event`.

### Tests

Vitest + Testing Library + `vitest-axe`. Test behaviour users see (roles, names, keyboard), not implementation. Cover: renders and default props, each variant class, controlled and uncontrolled use, keyboard operation, disabled, ref forwarding, `asChild` if supported, axe. Portal content (dialogs, menus) is found via `screen`, not `container`.

Things that trip new tests:

- Test files are type-checked with the react `tsconfig.json`, so an unused import (often `userEvent`) fails `npm run typecheck`, and `noUncheckedIndexedAccess` needs `fn.mock.calls[0]![0]`.
- `packages/react/src/test/setup.ts` stubs `ResizeObserver`, `scrollIntoView`, pointer capture and `<dialog>` `showModal`/`close`/Escape for jsdom. `matchMedia`, `IntersectionObserver` and `scrollBy` are still missing: guard with `?.` in the component or stub them in the test.
- Roles that surprise: items of a single-select `ToggleGroup` are `radio`s; `Menubar` triggers are `menuitem`s.
- `getByText` also matches `sr-only` text; scope it with `{selector: ...}`.
- jsdom prints `Not implemented: HTMLCanvasElement.prototype.getContext` during axe tests and `Not implemented: navigation`. Both are noise; the run still passes.

### Doc comments are required: `npm run check` enforces them

Every prop in an exported `*Props` interface or type, every exported component and every exported hook needs a `/** ... */` comment. The docs site props tables and the AI registry are generated from these comments, so a missing one is a hole in the docs.

- Prop: one plain sentence saying what it does and when to use it, with the default or allowed values (`/** Shows a spinner and ignores clicks. Default false. */`).
- Component or hook: one or two sentences, plus a one-line `@example` where it helps. For a hook, say what it returns, its parameters and what it does during server rendering.
- `npm run check` runs `packages/react/scripts/check-docs.ts`, which lists each file, line and name that is missing a comment and exits 1. Run `npm run check:docs -w @monoline/react` to run only this check.

## Parallel work: ownership rules

Several agents may build at once, each in its own worktree. To avoid conflicts:

1. Work only inside the folders and CSS files your task owns (named in your task). Do not edit another category's component or CSS files; open a note in your report instead.
2. Never hand-edit generated files (see "Generated files" below).
3. Shared files (`packages/tokens/src/tokens.ts` and the CSS it generates, `base.css`, `utilities.css`, `package.json`, `AGENTS.md`, `DESIGN.md`) belong to the `core` task. If you need a token, add it in your own CSS file as a component-scoped custom property (`--dialog-width`) and note it in your report.
4. Commit early and small, on your own branch. Message style: `button: add loading state`.
5. Finish with the Definition of done below, and report: what you built, what you could not finish, anything another task must change.

### Generated files

Regenerate them with their command and commit the output in the same PR as the change that caused it. CI regenerates and fails on any diff.

| Files | Command | Committed | Checked in CI |
|---|---|---|---|
| `registry/`, `llms.txt`, `llms-full.txt` | `npm run registry` | yes | `ci.yml` diff step |
| `packages/tokens/dist/` | `npm run tokens` | yes | `ci.yml` diff step |
| `packages/css/src/tokens.css`, `accents.css`, `options.css` | `npm run tokens` (from `packages/tokens/src/tokens.ts`) | yes | `ci.yml` diff step; `npm run check` and `npm run test:tokens` fail if stale |
| `packages/vscode/snippets/` | `node packages/vscode/scripts/build.ts`, after `npm run registry` | yes | `npm run test:vscode` in `ci.yml` |
| `packages/react/src/index.ts` and `styles.ts`, `apps/docs/src/**/*.generated.json`, `apps/docs/public/docs/`, `apps/docs/public/llms.txt`, any `dist/` except tokens | run by `test`, `typecheck`, `build`, `dev` | no, gitignored | n/a |

On a merge conflict in a generated file, take either side and run its command again; never merge it by hand.

### Start from `origin/master`

Local `master` can fall behind silently. Before you branch, run `sh scripts/sync-master.sh` (fast-forward only, quiet when current; a SessionStart hook runs it too), then branch from the remote: `git fetch origin && git switch -c <name> origin/master`. Never branch from local `master`. If the script refuses (dirty or diverged master), it says why and changes nothing.

## Definition of done (per component)

- [ ] Folder has all five files; `meta.json` valid; `index.ts` exports component and `*Props` types.
- [ ] CSS in its own file, tokens only, works in warm/dark/midnight, all eight accents and the font/corner/density options, at 360px and 1200px.
- [ ] Keyboard and screen reader behaviour implemented, listed in `meta.json`, and tested.
- [ ] `npm test`, `npm run typecheck` and `npm run check` pass.
- [ ] Your demos render in `packages/react/src/all-demos.test.tsx` (axe, no console errors; it runs automatically).
- [ ] The docs site shows every demo with no console errors (`npm run dev`, check the page).
- [ ] Copy follows `DESIGN.md` §7 (verbs, plain words, no exclamation marks). No private app, employer or customer names anywhere.
- [ ] No new dependency, or the reason is in the report.

## Style of work

- Small, reviewable, boring code. No abstractions without a second use.
- Say what you did in plain words. Do not claim a thing works until you ran it.
- When the spec is unclear, pick the convention from shadcn/ui or Radix, note the choice in the component's doc comment, and move on.
