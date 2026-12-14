# Roadmap: from a working kit to a library people choose

Last updated 2026-11-24. Status is checked against this tree (measured 2026-11-24; npm status as of 2026-11-20). Current state, per-area verdicts and costs: [audit/2026-current-state.md](audit/2026-current-state.md). The work now runs as milestones M0 to M6 in [MISSION.md](MISSION.md#milestones). Why we made big choices: [decisions/](decisions/). Older plans and research logs: [archive/](archive/).

## Where we are

| Area | State | Evidence |
|---|---|---|
| Components | 136 components and 23 hooks | `registry/index.json` (159 entries: 136 components plus 23 hooks; the folder holds 160 files with `index.json`) |
| Tests | 1,747 unit tests with axe and keyboard checks; every demo renders in a test | `npm test` |
| Real-browser checks | axe, overflow and console errors on every docs page in 3 themes at desktop and 375 px; e2e suite in Chrome (`scripts/e2e/tests`); Firefox and WebKit smoke (`scripts/e2e/cross-browser`) | `scripts/audit.ts`, `scripts/e2e` |
| Look options | 8 accents, 3 fonts, 3 corner styles, 3 densities, RTL; theme, accent and density also apply to a wrapper element (ADR 0012) | `packages/tokens/src/tokens.ts` (the token source, ADR 0014), `docs/rtl.md`, `npm run test:css-browser` |
| Tokens | One TypeScript source generates the token CSS, JSON, Figma variables, types and React Native values; the build fails on bad references; 126 contrast checks (3 themes × 8 accents and the default) | `npm run tokens`, `npm run test:tokens`, `npm run check` |
| Accessibility proof | axe and an accessibility-tree check for 41 components (0 fail, 3 distinct open findings in 10 occurrences). No NVDA, JAWS, VoiceOver or TalkBack run by anyone | `docs/a11y-report.md` |
| Docs | page per component, search, playground, themes, blocks, compare | `apps/docs` |
| AI-readable | `meta.json`, `registry/`, `llms.txt`, `llms-full.txt`, Markdown per page, MCP server, `AGENTS.md` | generated |
| Size | Button 0.9 KB gzip, Dialog 2.1, Select 4.6, everything 95.1 of 102.5; all CSS 21.0 of 22. `npm run size` passes | `npm run size`, `docs/bundle-report.md`, ADR 0002 |
| Published | npm has `@monoline/css`, `@monoline/react`, `@monoline/mcp` and `monoline` at 0.4.0; `@monoline/tokens` returns 404 (never published). This tree is 0.5.0, not published | `npm view <pkg> version` on 2026-11-20 |
| Used by anyone | no evidence | n/a |

## What we compete on

MUI, Ant Design, Mantine and shadcn/ui have years of community. We compete on a few things and then earn trust:

1. **Small.** Plain CSS, no runtime styling, per-component bundles.
2. **Accessible, with proof.** Axe and real-browser audits in CI. Assistive-technology results are still missing (Phase 4).
3. **AI-first.** Registry, `llms.txt`, Markdown per page, MCP server, a CLI that copies source.
4. **One themeable identity.** Monospace and thin rules by default; font, corners, density and eight accents on one switch.
5. **Copy or install.** Both routes from the same source.

Skip on purpose: 3D, WebGL and glow effects; enterprise-only widgets (Transfer, Cascader, Watermark) until someone asks; Tailwind as a dependency.

## Phase 0: ship it safely

| Step | Status | Evidence |
|---|---|---|
| 0.1 Per-module build and size budget | done | `scripts/size.ts`; budgets raised on purpose (all CSS 21 KB; Tooltip +0.3, Popover +0.3, DropdownMenu +0.2, Select +0.1 KB for anchor positioning), see ADR 0002 |
| 0.2 Green CI on GitHub | unverified | workflows exist in `.github/workflows`; run history not read |
| 0.3 Publish to npm with provenance | open | workflow, `scripts/release.ts` and a release dry run exist; the owner decides when to publish. `@monoline/tokens` has never been published |
| 0.4 Clean installs in Vite, Next.js, Astro, React Router | done | `npm run install-smoke` (`scripts/install-smoke/run.ts`), `examples/starters/{vite,next,astro,react-router}`. A React Router starter stands in for Remix. M4: each starter is served and checked in headless Chrome; levels per platform in `docs/compatibility.md` |
| 0.5 React 18 and 19 matrix | done | `react-matrix` job in `.github/workflows/ci.yml` (run history not read) |
| 0.6 Real-browser interaction tests | partial | `scripts/e2e` runs in Chrome. Firefox and WebKit run a smoke test only (`scripts/e2e/cross-browser/smoke.mjs`) |
| 0.7 CSS split with `@layer` | done | `core.css` plus per-component files; layers added in `packages/css/scripts/bundle.ts` (ADR 0003) |

## Phase 1: make it consistent

| Step | Status | Evidence |
|---|---|---|
| 1.1 API audit | done | `docs/archive/api-audit.md`; prop-name aliases left out on purpose |
| 1.2 State attributes | partial | rule in `AGENTS.md`; `packages/react/src/api-consistency.test.tsx` covers some |
| 1.3 Slot and class naming | partial | rule in `AGENTS.md`; not audited page by page |
| 1.4 Token completeness | done, unreleased | `CHANGELOG.md` Unreleased; forced-colors and more-contrast tokens in `packages/css/src/utilities.css` (ea6b4e5). The `--bp-*` tokens are not used by any media query |
| 1.5 Behaviour parity with WAI-ARIA | partial | `docs/a11y-report.md` lists open findings |
| 1.6 Bug sweep | partial | tooltip no longer closes on focus scroll, context-menu demo trigger is a button, Drawer close has a test (43f5096). Combobox no longer opens on focus alone and toast focus proxies left the Tab order. Open Chrome re-test of `docs/e2e-findings.md` is not done |
| 1.7 Docs playground | done | `apps/docs/src/page/playground.tsx` |
| 1.8 Component contract (M3) | done, unreleased | The component standard in `AGENTS.md`; variant check in `npm run check` (ADR 0020); required handlers and names in the types (ADR 0019); 16 components off Radix with the same props, each smaller (ADRs 0016, 0017, 0018, 0021), Radix left in 5 files; the per-component migration plan is in `docs/audit/2026-current-state.md` |

## Phase 2: fill the real gaps

Done: date range picker, range calendar, time field, tour, resizable panels, mentions, tree select, overflow list, copy button, image gallery, notification, sortable list, virtual list, app shell (`sidebar`, `navbar`, `app-shell`, `page-header`). All are under `packages/react/src/components`.

Open: tests against react-hook-form and TanStack Form (no test workspace).

## Phase 3: ecosystem

| Step | Status | Evidence |
|---|---|---|
| 3.1 Templates | done, no blog starter | `examples/{dashboard,auth-settings,landing}` |
| 3.2 Blocks gallery | done | `apps/docs/src/site/Blocks.tsx` |
| 3.3 MCP server | done | `packages/mcp`, `packages/mcp/README.md` |
| 3.4 Theme presets and builder | partial | `apps/docs/src/theme-builder.tsx`, `site/Themes.tsx` |
| 3.5 Figma kit | partial | variables only: `packages/tokens/dist/figma-variables.json`. No component kit |
| 3.6 Editor support | partial | `packages/vscode/snippets`; no props autocomplete |
| 3.7 Versioned docs, changelog, migration guides | partial | changelog notes breaking changes; no versioned docs or migration page |

## Phase 4: earn trust

- Manual screen-reader testing on the core 15 components: not started. Needs the owner; the script is in `docs/screen-readers.md`.
- Benchmark page: `apps/docs/src/site/Compare.tsx` exists. The written benchmark (2026-11-20) is `docs/archive/BENCHMARK.md`.
- Governance: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` exist. No RFC process; decisions go in `docs/decisions/`.
- Real users: no evidence yet. Dogfood first, then three outside projects.

## Platforms (M4)

Levels and the command behind each: [compatibility.md](compatibility.md).

| Item | Status | Evidence |
|---|---|---|
| Web: Vite, Next.js App Router (Server Components), Astro, React Router | supported | `npm run install-smoke`, React 18 and 19 (Next 19 only) |
| Electron, Tauri | experimental: run locally, not in CI (ADR 0022) | `npm run install-smoke:desktop`; macOS arm64 only |
| React Native (`@monoline/native`) | deferred (ADR 0023): owner is the project owner; at each milestone close and at M6 the lead checks triggers 1-4 and records the result here; no trigger by 1.0 means no-go and the spike moves to `docs/archive/` or is deleted | `examples/native-spike`, `docs/decisions/0023-react-native.md`. 2026-12-12 (M4 close): triggers 1-4 not fired (no requests, no device CI, `@monoline/tokens` unpublished, React Native has no invalid state) |
| `.btn:disabled` opacity 0.55 instead of `--opacity-disabled` (0.5) | open | `packages/css/src/components/02-buttons.css:4`; found by the native spike (ADR 0023) |
| `.input-sm` / `.input-lg` pad with raw `10px` / `18px`, not tokens | open | `packages/css/src/components/03-form-fields.css:12-13`; the spike uses `--s3` / `--s4` (ADR 0023) |

## Platform enhancements

Newer browser features are used behind detection with the old code as fallback (ADR 0004).

| Item | Status | Evidence |
|---|---|---|
| CSS anchor positioning for floating layers | prototype, opt-in (`data-anchor="native"` on `<html>`); off by default because a Select near the viewport edge shrank instead of flipping | `nativeAnchor()` in `packages/react/src/components/popover/float.tsx` (e2eb539, 6d8ea26); applies collision padding at viewport edges and reports the flipped `data-side`. Tooltip, Popover, DropdownMenu and Select budgets were raised by 0.3, 0.3, 0.2 and 0.1 KB for it (dde5ece, 6d8ea26) |
| Find in page for closed Accordion and Collapsible | done | `packages/react/src/utils/until-found.ts` (43f5096, ADR 0005) |
| Scroll-driven animation, `@starting-style`, container queries, `interpolate-size` | not started | no uses in `packages/css/src` or `packages/react/src` |

### Candidates, ranked by value

Moved from STRATEGY §13 (archived). Status is the `modern-web-guidance` skill's Baseline wording, read 2026-11-20; re-check it before starting an item. ADR 0004 sets the rule: Widely available needs no fallback, anything newer is an enhancement behind detection with the current code as fallback, same props and `data-state`, tested in Chrome with the feature on and off, then `npm run size`.

| # | Feature | Status (2026-11-20) | Replaces | Components | Effort |
|---|---|---|---|---|---|
| P1 | Popover API (`popover`, light dismiss, top layer) | Newly available; `popover="hint"` Limited | open state, outside click, Escape, z-index | Popover, Tooltip, HoverCard, DropdownMenu, ContextMenu, Menubar, Select list, Toast | L |
| P2 | CSS anchor positioning | Limited | flip and shift code in `float.tsx` | same as P1, plus the Tabs underline | L; prototype exists (table above, ADR 0006) |
| P3 | Invoker commands (`command`, `commandfor`) | Newly available | click handlers that open dialogs, popovers, disclosures | Dialog, Drawer, AlertDialog triggers, Accordion, Collapsible | M |
| P4 | `<dialog closedby>`, `overscroll-behavior` | Limited | outside-click script on the modal | Dialog, Drawer, AlertDialog | S |
| P5 | Container queries (size) | Widely available | viewport media queries and `useMediaQuery` for layout | blocks, Sidebar, AppShell, DataTable cards, Stat grids | M |
| P6 | `:has()`, `:user-valid` / `:user-invalid` | Widely available | JS that toggles parent classes; validate-after-interaction scripts | Field, Form, Input, Checkbox and Radio cards | S |
| P7 | `color-scheme` + `light-dark()` | Widely / Newly available | `matchMedia` for an auto theme | tokens, ThemeProvider (two schemes only, so `data-theme="auto"` and native controls) | M |
| P8 | `field-sizing: content` | Newly available | JS autosize | Textarea, Input, TagsInput | S |
| P9 | `@starting-style` + `transition-behavior: allow-discrete` | Newly available; `display`/`overlay` transitions Limited | presence logic for enter and exit | Dialog, Drawer, Popover, Toast, Collapsible | M |
| P10 | `<details name>`, `::details-content`, `interpolate-size` | Newly available; `interpolate-size` Limited | JS height measurement | Accordion, Collapsible, Tabs panels | M |
| P11 | Same-document View Transitions | Newly available | hand-built cross-fades | docs navigation, Tabs, SortableList, Tour | M |
| P12 | Scroll-driven animations | Newly available | `scrollHeight` handlers | ScrollProgress | S |
| P13 | `ariaNotify()` | Newly available | hidden live-region nodes | Toast, Alert (keep `role="status"` as the base) | S |
| P14 | `focusgroup` | Limited | Radix roving focus | Tabs, Toolbar, Menu, RadioGroup, ToggleGroup | L, later |
| P15 | Customizable `<select>` | Limited | the own listbox | NativeSelect first | M, later |

Order: P4, P6, P8, P12, P13 first (small, one PR each); then P5 and P7; then P3 and P1 together; P2 last of the large ones; P9 to P11 once a motion setting can switch them off. The source guides are in [GoogleChrome/modern-web-guidance-src](https://github.com/GoogleChrome/modern-web-guidance-src); per-feature links are in the archived STRATEGY §13.

## 1.0 criteria

Moved from STRATEGY §9 (archived). Do not call it 1.0 until every line is true.

| # | Criterion | Check |
|---|---|---|
| 1 | No open High bug from any audit | `docs/a11y-report.md`, `docs/e2e-findings.md`, `docs/audit/` |
| 2 | Human screen-reader results published for the 15 core components | [screen-readers.md](screen-readers.md) |
| 3 | Every component has an accessibility-tree expectation | `npm run ax` report |
| 4 | Migration notes for every breaking change since 0.4.0 | `CHANGELOG.md` |
| 5 | Deprecation policy written and used at least once | [releasing.md](releasing.md) |
| 6 | 10 public projects use it; 3 are not owned by the author | search and issues |
| 7 | Size budgets met | `npm run size` |
| 8 | A first-run CI job against the published packages, green for 30 days | CI history |
| 9 | Agent evaluation passes (MISSION M5 agent usability test) | its report |

Until 1.0: semver, a minor may change class names, every change listed in `CHANGELOG.md`. After 1.0: no breaking change inside a major; deprecations last at least two minors.

## Quality gates

- `npm run check`: CSS lint (contrast, raw colours, motion), doc comments on every prop, registry, typecheck, tests
- `npm run size`: per-component and CSS budgets
- `node scripts/audit.ts`: real-browser axe, overflow, console errors; `--visual` writes and compares local screenshots (no CI job: it diffed byte-exact PNGs against its own base and was ignored)

## Measures of success

| Measure | Target |
|---|---|
| One Button, gzip | at most 2.5 KB (now 0.8) |
| Typical 10-component app, gzip | JS under 25 KB, CSS under 10 KB |
| Axe violations across all pages, themes and accents | 0, in CI |
| Clean install works in Vite, Next.js, Astro, React Router (stands in for Remix) | all four, in CI (`install-smoke`) |
| Every component documented: install, usage, API, accessibility, styling | 100 percent |

## Risks

- **Solo maintenance.** 159 registry entries (136 components, 23 hooks) is a lot to keep correct. Mitigation: the gates above, and no component without tests and a demo.
- **Trust.** Nobody adopts an unproven kit. Mitigation: publish audit results, ship templates, dogfood.
- **Size budgets.** All CSS is near its 21 KB budget, so a new component can fail `npm run size`. Raise a budget only on purpose.
- **Radix drift.** NavigationMenu, Toast, Slider and DirectionProvider still use Radix (the list is in `docs/bundle-report.md`). Mitigation: React 18 and 19 matrix in CI, and dependency updates in CI.
