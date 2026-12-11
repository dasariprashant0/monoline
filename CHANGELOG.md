# Changelog

Versions follow [semver](https://semver.org). Before 1.0, a minor version may change class names; each change is listed here.

## Unreleased

### Breaking (types)

- NotificationCenter: `onMarkRead`, `onMarkAllRead` and `onClear` are required. Without one at runtime, its button is not rendered (ADR 0019).
- BlockLogin, BlockSignup and BlockSettingsForm: `onSubmit` is required. Without it at runtime, the submit button is not rendered.
- Command: every item's `onSelect` is required. Items without it at runtime are not listed.
- BlockPricing: `onSelect` is required unless every tier has `href`. A tier with neither renders no button.
- Tree, SortableList, Rating, OtpInput, Carousel, AvatarGroup, VirtualList, IconButton and ButtonGroup accept `aria-labelledby` in place of `aria-label`; one of the two is required. Their props types are now type aliases, so an `interface` cannot extend them.
- SegmentedControl, Progress, Toolbar and Slider accept `aria-labelledby` in place of `aria-label`; one of the two is required. A range Slider names each thumb with the label followed by "minimum" or "maximum" either way. Their props types are now type aliases.
- TabsList and ToggleGroup require `aria-label` or `aria-labelledby`. Toggle and ToggleGroupItem require one when their children are not plain text (an icon), unless `asChild` is set. `ToggleProps`, `TabsListProps` and `ToggleGroupItemProps` are now type aliases (ADR 0019).

### Deprecated

- Switch `asChild` does nothing useful since Switch renders a native button; it will be removed in 1.0.
- SelectContent `position` is ignored (the list is always positioned against the trigger); it will be removed in 1.0.

### Added

- **Variant check** in `npm run check` (ADR 0020): every value of a component's styling unions (`variant`, `size`, `tone`, `orientation` and others) must reach a class or `data-*` selector that exists in its stylesheet; behaviour-only unions are listed with a reason.
- **The component standard** in `AGENTS.md`: files, props, handlers, controlled and uncontrolled state, parts and `classNames`, refs, state attributes, server and client boundaries, and doc comments.
- `AccordionSingleProps`, `AccordionMultipleProps`, `ScrollAreaViewportProps` and `DialogProps` types; `DialogHeader` and `DialogFooter` forward refs; a style for `Accordion orientation="horizontal"`.
- **`Toc` component** (`@monoline/react`, `toc.css`): an "On this page" list of links to a page's headings, with the current one marked `aria-current="location"` and an accent bar that follows it along a thin rule. The docs rail uses it.
- **Accessibility settings in `@monoline/css`:** under `prefers-contrast: more`, `--muted`, `--border` and `--rule` move towards the text colour (`npm run check` tests `--muted` at 7:1 and `--border` at 3:1; `--rule` is not tested). Under `forced-colors: active`, the colour tokens map to system colours so fills, SVG strokes and the focus ring stay visible. Both are in `utilities.css`, the last layer. `npm run check` also fails if a stylesheet re-enables motion with `!important` and lists literal animation durations.
- **Find in page for closed Accordion and Collapsible panels.** Where the browser supports `hidden="until-found"`, closed panels stay in the DOM so Ctrl+F finds their text and opens them. Other browsers unmount them as before. In Chromium and Safari the closed panel's contents are now always mounted: effects run on mount and inputs inside closed panels stay in their forms (see ADR 0007).
- **CSS anchor positioning** for the shared floating layer (`anchor-name`, `position-area`), opt-in with `data-anchor="native"` on `<html>` (and only where the browser supports it); `place()` stays the default, because in Chrome e2e the native path let a Select near the viewport edge shrink instead of flip. Collision padding is applied on viewport edges and the flipped side is reported in `data-side`.
- **Install and cross-browser checks:** CI runs the unit tests on React 18 and 19, `npm run install-smoke` installs the packed packages into clean Vite, Next.js, Astro and React Router starters (`examples/starters/`), and the `cross-browser` job in `.github/workflows/e2e.yml` runs `scripts/e2e/cross-browser/smoke.mjs` on Firefox and WebKit (`ci.yml` does not run it; the Chrome e2e suite runs in the other `e2e.yml` job).

- **Props and types from the audit fixes (all optional, nothing removed):** a `labels` object for the built-in strings of Pagination, NumberInput, Calendar, RangeCalendar and FileUpload; `open`, `defaultOpen` and `onOpenChange` on DatePicker and DateRangePicker, and `size` on DateRangePicker; `invalid` on Switch; `onSearchError` on Mentions; exported prop types for Popover, Select, Table, HoverCard, DropdownMenu and the Radix wrappers.
- **CLI:** `monoline add` now copies the shared helpers a component imports (`utils/slot.tsx`, `utils/overlay.ts`, `utils/cx.ts`), so copied Button, Card and Dialog compile. The registry lists `radix-ui` as a dependency only for components whose copied files import it.
- **`@monoline/tokens` React Native values:** `native.json`, exported as `@monoline/tokens/native.json`, with colours per theme and accent (resolved to `#RRGGBB` or `rgba()`) and lengths, durations (ms) and the easing curve as numbers.
- **Starters set the theme before the first paint:** the Vite, Next.js, Astro and React Router starters inline `themeScript` with the same options as their `ThemeProvider` and no longer hard-code `data-theme` (ADR 0013). The Next.js root layout is the getting-started guide's snippet, and its page is a Server Component that renders `@monoline/react` components.
- **`install-smoke` checks what a visitor gets:** it serves each starter, checks the inline theme script in the served HTML, finds a representative set of 12 components in the server HTML and after hydration in headless Chrome (Dialog opens, no console errors), and checks that the first paint's accent equals the hydrated one.
- **Electron and Tauri starters** and `npm run install-smoke:desktop`, which installs the packed tarballs into each app and checks the representative set inside the shell under a strict CSP (local only; ADR 0022).
- **`docs/compatibility.md`:** each platform and feature with its level (supported, experimental, unsupported, unverified) and the command that showed it.
- **React Native spike** in `examples/native-spike` (private, not published): Button, Input and Switch on React Native with the token values. ADR 0023 defers `@monoline/native`.

### Changed

- **Off Radix** (props and refs unchanged; gzip before → after): Switch 5.8 → 2.0, Label 1.9 → 0.7, Checkbox 6.8 → 2.2, RadioGroup 10.8 → 2.8 KB (ADR 0016); Tabs 9.6 → 2.7, ToggleGroup 8.9 → 2.6, SegmentedControl 8.9 → 2.2, Toolbar 9.4 → 2.2, Toggle 3.2 → 0.9 KB (ADR 0017); AspectRatio 1.9 → 0.7, Separator 2.0 → 0.7, Progress 3.1 → 1.1, Avatar 3.5 → 1.0 KB, and Sidebar uses Monoline's own `Slot` (ADR 0018); Collapsible 5.6 → 1.8, Accordion 9.6 → 2.9, ScrollArea 7.8 → 2.9 KB (ADR 0021). NavigationMenu, Toast, Slider and DirectionProvider stay on Radix.
- Switch, Checkbox and RadioGroup render a hidden native input inside a form (name, value, required, disabled, `form`, reset), as Radix did.
- Tabs, ToggleGroup, SegmentedControl, Toolbar and RadioGroup: the list, group or toolbar element is no longer focusable (its tabindex and inline `outline: none` are gone); the active item, else the first enabled one, is the Tab stop, already in server-rendered HTML (Radix rendered none until hydration). Items carry `data-roving-item` instead of `data-radix-collection-item`.
- A closing Collapsible or Accordion panel, or a ScrollArea scrollbar, no longer waits for a CSS exit animation. Accordion triggers no longer carry `data-radix-collection-item`. ScrollArea is a `'use client'` module.
- Avatar `asChild` merges onto its image or initials (it threw under Radix). Switch, Checkbox and RadioGroup keep a consumer's `stopPropagation()` from reaching the form through the hidden input, as Radix did.
- Popover, menu panels and Tooltip follow the `data-radius` corners option.
- The all-CSS size budget is 22 KB (was 21; owner approved). The DropdownMenu budget is 4.7 KB (was 4.5); `scripts/size.ts` has budget rows for every component that left Radix.
- Context-based parts (for example `DialogTitle` outside `Dialog`) throw a clear Monoline error when used outside their root. A Modal sets `aria-labelledby` only while a title is rendered.
- Built CSS has a new layer, `monoline.options`, between components and utilities. `data-radius`, `data-font` and `data-density` rules moved out of `monoline.tokens` into it, so options restyle components in every bundle. The layer order is `base, tokens, components, options, utilities`.
- The all-CSS size budget is 21 KB (was 20). The anchor-positioning path and the audit fixes raised the budgets in `scripts/size.mjs` (owner approved): Button 0.9, Dialog 2.2, AlertDialog 2.1, Drawer 2.2, Tooltip 3.4, Popover 3.4, DropdownMenu 4.5, Select 5.9 and Everything 102 KB.
- Design tokens have one source, `packages/tokens/src/tokens.ts` (ADR 0014). `packages/css/src/tokens.css`, `accents.css` and `options.css` are generated from it by `npm run tokens`, with a new layout (one declaration per line). Token names, values, selectors and order are unchanged, `@monoline/css/dist/tokens.json` and `monoline.min.css` are byte-identical, and `monoline.css` and `core.css` differ only in whitespace and a generated-file comment.
- The token build fails on a reference to an undefined token, a reference cycle (also one that only a theme or accent closes), a token declared twice in one layer, and a malformed `var()` or one with a fallback. A misspelt reference also fails the type check.

### Fixed

- **DropdownMenu, ContextMenu and Menubar:** the check mark and radio dot are hidden SVGs, so a checked item's name no longer starts with "✓" and type-ahead reaches it.
- **Toast:** the two Radix viewport focus proxies are hidden from assistive tech (a11y finding T1, closed).
- **Field:** a Field's `required` and description reach Switch, Checkbox and Select.
- **Docs:** a heading inside a live example no longer gets a "#" link (it nested a link inside the interactive Card demo).
- The NavigationMenu Escape test opens the panel by keyboard; with a pointer click, Radix's 200 ms hover-open timer could reopen the panel after Escape.
- **Scoped theming:** `data-theme`, `data-accent` and `data-density` on a wrapper now re-derive `--rule`, `--wash`, `--ink-*`, `--hatch`, `--focus-ring`, `--control-*` and `--window-pad` (ADR 0012). Changed with it: an app override of one of those tokens on `:root` alone no longer reaches inside such a wrapper; write it on `:root, [data-theme]`.
- **`themeScript()`** escapes its options (a `defaultTheme` or `storageKey` containing `</script>` could break out of the inline script) and still applies the app's look when `localStorage` is blocked. It also takes `accent`, `font`, `radius`, `density` and `dir`, so a first visit paints the app's look before hydration (ADR 0013).
- Components that read Field context carry `'use client'`, so they work in Next.js Server Component trees; `useIntersection` no longer loops on inline thresholds; `useControllableState` returns a stable setter.
- A tooltip no longer closes when keyboard focus scrolls its trigger into view.
- `@monoline/tokens`: `--heading-1` and `--heading-2` are type tokens (`TypeToken`, the Typography collection), not colours. `ColorToken` no longer lists them.
- A combobox no longer opens on focus alone, and the toast's focus proxies are out of the Tab order.
- The context-menu demo trigger is a focusable button, so Shift+F10 works.

## 0.5.0 - 2026-11-20

New design tokens, a redesigned docs site, and the docs now live at https://monoline.prashantdasari.com.

### Added

- **More design tokens in `@monoline/css`**, all additive and with no visual change at the default settings: `--weight-regular|medium|bold`, `--leading-tight|normal|relaxed`, a radius scale `--radius-sm|md|lg` derived from `--radius` (so `data-radius="soft|round"` moves every step), `--container-sm` to `--container-2xl`, breakpoints `--bp-xs` to `--bp-2xl`, `--shadow-popover`, `--shadow-toast`, `--focus-ring`, `--border-width` and `--opacity-disabled`. Component stylesheets now read the weight, leading, focus ring, disabled opacity and toast shadow tokens instead of literals. `@monoline/tokens` exports the new tokens (weights and leading in `Typography`, containers and breakpoints in `Spacing`, the radius scale in `Radius`; shadows, focus ring, border width and disabled opacity are listed in `$skipped`).
- The breakpoint tokens are for JavaScript and documentation only: CSS cannot use a variable inside `@media`. The built-in stylesheets still use their own widths (560, 600, 760, 800, 860, 900, 1100 px and 40rem, 64rem); aligning them would change tablet layouts and is a separate decision.

### Changed

- The repository is now `dasariprashant0/monoline` and the docs moved from GitHub Pages to https://monoline.prashantdasari.com; the package `homepage` fields point there.
- The docs site is redesigned (home, `/docs` routes, tabs, sidebar, playground page).
- Card, dialog, alert, code block, empty state, segmented control and kbd set `border-radius: var(--radius-md)` in their own stylesheets; the `[data-radius]` selectors for them in `options.css` are gone. Badge, tag and button keep their `options.css` rules (round makes them pills).

## 0.4.0 - 2026-11-16

Much lighter, with a few breaking changes. Whole library 123.6 to about 95 KB gzip; a Dialog is 1.8 KB (was 14.1), a Select 4.9 KB (was 32.4), a Button 0.7 KB (was 1.8).

### Breaking

- **`Button` now defaults to `variant="solid"`** (was `line`): the primary action, as in shadcn/ui, Mantine and Chakra. Use `variant="line"` for secondary buttons. `IconButton`, `CopyButton` and the other built-in buttons pass `variant="line"` themselves, so their look does not change. The CSS classes are unchanged: `.btn` plus `.btn-solid` or `.btn-line`.
- **Dialog, AlertDialog, Drawer and Command** use the native `<dialog>` element with `showModal()` (free focus trap, inert page, Escape, top layer). Content refs are `HTMLDialogElement`. `forceMount` and `asChild` on content are gone; Dialog keeps `modal`.
- **Popover, Tooltip, HoverCard, Select, DropdownMenu, ContextMenu and Menubar** use one shared floating layer (side, align, offsets, flip, shift) instead of Radix and floating-ui. Menus and popovers are non-modal: the page stays interactive and a press outside closes them. The Radix `modal` prop and `forceMount`/`asChild` on content are gone. `--radix-select-*` and `--radix-popover-*` custom properties are replaced by `--anchor-width` and `--available-height`. The Select list keeps its items mounted (hidden) while closed so the trigger can show the chosen text.
- The `asChild` Slot is Monoline's own (`utils/slot.tsx`), not Radix's.

### Added

- **Shell components:** `Sidebar`, `Navbar`, `AppShell`, `PageHeader` and `BreadcrumbsAuto`; `block-dashboard-shell` is rebuilt on them with the same props.
- **`@monoline/tokens`:** design tokens as W3C JSON, Figma variables, CSS and TypeScript types, generated from `@monoline/css`.
- **CLI:** `monoline diff`, `update` and `search`, plus `add --all` and `add --category`.
- **VS Code snippets** generated from the registry.
- **Per-component CSS is the recommended path:** `@monoline/css/core.css` plus `@monoline/css/components/<name>.css`. Each bundle includes the CSS of every component it renders, and `@monoline/react` exports a generated `styles` map. Measured: core 3.4 KB gzip, core plus the landing example 6.2 KB, plus the dashboard example 10.3 KB, against about 19 KB for everything.
- `Text` accepts `fullWidth`; heading scale tokens `--heading-1` and `--heading-2`; `.flow` (and `--flow`) is documented and applied by Card, Dialog and `.prose` content.
- **Docs:** every docs route is prerendered to `dist/<route>/index.html` with a sitemap and robots.txt (deep links work on static hosts); a load-only-what-you-use guide; `docs/bundle-report.md` from `node scripts/size.mjs --detail`.

### Accessibility and quality

- An accessibility-tree check for 41 components (`npm run ax`, report in `docs/a11y-report.md`) and a screen-reader testing guide. This is a proxy for screen-reader behaviour, not a replacement for testing with NVDA, JAWS or VoiceOver.
- New real-browser audits: every overlay on every docs page, and the three example apps (contrast, text overlap, hover and focus in each state).
- Fixes: native select arrow matches the custom select in every theme; horizontal tab lists scroll instead of widening the page on phones; dialog titles leave room for the Close link; a docs heading anchor no longer leaks into a dialog's accessible name; calendar outside-day hover contrast.
- 1,446 unit tests and 123 real-browser tests; CI runs the accent audits in parallel.

## 0.3.0

Monoline is now a monorepo: `@monoline/css`, `@monoline/react`, the `monoline` CLI and a docs app.

- **129 components and hooks** (was 28 on the first monorepo cut): forms (combobox, autocomplete, multi-select, tags-input, calendar, date-picker, time-picker, color-picker, OTP, number and password inputs, file-upload), overlays (alert-dialog, drawer, hover-card, context-menu, menubar, toast), data display (data-table, tree, timeline, carousel, table, stat), navigation (navigation-menu, stepper, toolbar), layout (stack, flex, box, grid, container), 13 effects, 11 page blocks and 23 hooks.
- **Look options.** Nine accents (added rose, teal, amber, slate), `data-font`, `data-radius` and `data-density` in `packages/css/src/options.css`. All accents pass the contrast checks in every theme.
- **CLI.** `npx monoline add | list | info | init` copies components from `registry/`.
- **AI-readable.** `meta.json` per component, generated `registry/`, `llms.txt`, `llms-full.txt`, `AGENTS.md`.
- **Quality.** A test renders every demo with axe and a no-console-errors check; `npm run check` also tests contrast across 3 themes and 9 accents.
- **Docs site.** Search, a Customise panel (theme, accent, font, corners, density), guides and per-component pages.
- **Research.** `docs/research/` compares 12 libraries and the roadmap is in `docs/ROADMAP.md`.

## 0.2.0

The kit is now general purpose and named Monoline (was `@personal/ui`).

- **Rename.** Package `monoline-ui`; the `brand.css` override is replaced by `data-accent` presets: orange (default), green, blue, violet, in `css/accents.css`.
- **New components.** Checkbox, radio, range, progress, spinner, skeleton, table, accordion, tooltip, dropdown menu, breadcrumb, pager, steps, top bar, avatar, tag, stat, prose, link, divider, skip link, input group, field states, toast region.
- **Layout utilities.** `css/utilities.css`: container, section, flow, cluster, grid, split, gap helpers, responsive hide.
- **Behaviours.** `js/monoline.js`: tabs, dropdown dismissal, drawer, dialog, toast, copy, theme and accent switching with saved choice. Optional.
- **Distribution.** `css/monoline.css` and `.min.css` for a CDN link, `tokens/tokens.json` (W3C design tokens format), npm exports.
- **Quality.** `npm run check` tests 63 contrast pairs across 3 themes and 5 accents and bans raw colours in components; CI runs it and verifies the built files are committed.
- **Docs.** The docs site at the repo root replaces the example page and the old gallery as the main reference.
- **Print styles** and a `.skip-link`.

## 0.1.0

First version: tokens, base, components, React wrappers, three themes.
