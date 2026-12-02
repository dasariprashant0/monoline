# 0018: Small primitives on native elements

Status: accepted (M3, 2026-12-02, after an independent review; changes applied). AspectRatio, Separator, Progress and Avatar are migrated, and Sidebar's `Slot` import moved to Monoline's own. DirectionProvider and `utils/direction.ts` stay on Radix in M3 (see Consequences).

## Context

- [ADR 0001](0001-native-dialog-and-own-floating-layer.md) kept on Radix only what has "roving focus, collections or presence logic". AspectRatio, Separator, Progress and Avatar have none of those: each is one or two elements with a few attributes, and Avatar adds an image preload. Sidebar imported Radix only for `Slot`, which Monoline already has (`utils/slot.tsx`).
- M3 rule ([MISSION.md](../MISSION.md) M3, decision 4 of the M3 shared rules): leave Radix only where the own version is **smaller (gzip) and equally accessible**, with evidence for both, and with no public API change.
- "Equally accessible" here means: the same role, `aria-*` and `data-*` output, the same behaviour that a screen reader user meets (Avatar: no broken image, the initials named by `name` until the image has loaded), and every existing test passing unchanged. What Radix 1.8.1 does, read from its source in `node_modules/@radix-ui/react-*/dist/index.mjs`:
  - **AspectRatio** (1.2.0): an outer `div` (`position: relative; width: 100%; padding-bottom: 100/ratio %`, `data-radix-aspect-ratio-wrapper`) and an inner `div` that gets the ref and props, with the caller's `style` merged under `position: absolute; inset: 0`. `ratio` defaults to 1.
  - **Separator** (1.2.0): `data-orientation` always; `decorative` gives `role="none"`, otherwise `role="separator"` plus `aria-orientation` only when vertical; an unknown orientation falls back to horizontal; the caller's props are spread last.
  - **Progress** (1.2.1): `role="progressbar"`, `aria-valuemin=0`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` (from `getValueLabel`, default the rounded percentage) only for a valid value; `data-state` `indeterminate | loading | complete`, `data-value`, `data-max` on the bar and on the indicator. An invalid `max` (zero, negative, NaN) becomes 100 and an invalid `value` (outside 0 to max) becomes null, as in Radix 1.2.1, neither logs.
  - **Avatar** (1.3.1): the image is preloaded with `new window.Image()` in a layout effect and rendered only once it has loaded (a cached image counts at once); the fallback renders whenever it has not; a new `src` shows the fallback until it loads. On the server no layout effect runs, so only the fallback is in the HTML. `onLoadingStatusChange` and the fallback's `delayMs` exist on Radix's parts, but Monoline's `Avatar` never exposed its parts, so neither is in its API.

## Options considered

### A. Keep the four on Radix

| Dimension | Assessment |
|---|---|
| Size | 1.93 to 3.50 KB gzip each; most of it is Radix's `Primitive`, `Slot`, `compose-refs` and context plumbing |
| Accessibility | Proven |
| API | Unchanged, but typed as `ComponentPropsWithoutRef<typeof Radix.Root>`, so our public types follow Radix's |
| Maintenance | None now; a Radix upgrade can change markup under us |

**Pros:** no work, no risk.
**Cons:** a Separator costs 2 KB for one `div`; the docs prop tables show Radix's types, not ours.

### B. Native elements that mirror Radix's output (chosen)

| Dimension | Assessment |
|---|---|
| Size | 0.71 to 1.12 KB gzip each (−1.2 to −2.6 KB) |
| Accessibility | Same markup and attributes, proven by tests written against Radix first |
| API | Same props, same types, same ref element, now written out with a doc comment each |
| Maintenance | 15 to 50 lines per component that we own, including Progress's validation and Avatar's preload |

**Pros:** smaller; our own documented prop types; `asChild` through `utils/slot.tsx`, which is already in every bundle that uses another Monoline part.
**Cons:** we own Avatar's load-state edge cases and Progress's validation messages.

### C. Native elements with different markup (`aspect-ratio` CSS, `<hr>`, `<progress>`, a plain `<img>`)

| Dimension | Assessment |
|---|---|
| Size | Smallest |
| Accessibility | Good, but different: `<progress>` has its own role mapping and no `aria-valuetext`; a plain `<img>` shows a broken-image icon and an empty box while loading; `<hr>` is always a separator, so `decorative` would need `role="none"` anyway |
| API | Breaks it: the AspectRatio ref would point at the only element (no wrapper), `ratio` sizing would move from the wrapper's padding to the element, the Progress ref type and `.progress-fill` markup would change, Avatar's initials would no longer hide a slow image |
| Maintenance | Least code |

**Pros:** the platform does more of the work.
**Cons:** a breaking change to refs, markup and CSS hooks, which M3 does not allow without a migration path. AspectRatio with the CSS `aspect-ratio` property is worth revisiting in a major version.

## Decision

Option B for all four, and Sidebar imports `Slot` from `utils/slot.tsx`. Each component renders the same elements, attributes and nesting as its Radix version; `asChild` is kept where it type-checked and goes through Monoline's `Slot`.

### Evidence per component

| Component | Before (gzip) | After (gzip) | Props and ref | Tests | Browser | Kept on Radix because |
|---|---|---|---|---|---|---|
| AspectRatio | 1.93 KB | 0.73 KB | identical prop list, `HTMLDivElement` | 8 existing unchanged; 1 added (wrapper attribute, relative full-width wrapper, absolute fill that the caller's `style` cannot undo); all 9 pass against Radix too | `npm run test:css-browser` 771 ok | n/a |
| Separator | 2.00 KB | 0.71 KB | identical prop list, `HTMLDivElement` | 8 existing unchanged; 2 added (unknown orientation falls back to horizontal, `asChild` onto `<hr>`); all 10 pass against Radix too | `npm run ax` 42/42 | n/a |
| Progress | 3.08 KB | 1.12 KB | identical prop list, `HTMLDivElement` | 12 existing unchanged; 6 added (`aria-valuemin`, `aria-valuetext`, `data-value`/`data-max` on bar and fill, indeterminate attributes, `getValueLabel`, value over max and invalid max with Radix's messages, caller override of `aria-valuetext`); all 18 pass against Radix too | `npm run ax -- --grep progress` ok | n/a |
| Avatar | 3.50 KB | 0.95 KB | identical prop list, `HTMLSpanElement` | 10 existing unchanged; 5 added (image shown and initials dropped once loaded, initials kept on error, initials again while a new `src` loads, cached image with no flash, server HTML has initials and no `<img>`); all 15 pass against Radix too | `npm run ax` 42/42 | n/a |
| Sidebar (`Slot` only) | 6.84 KB | 5.58 KB | unchanged | 14 existing unchanged; 1 added (`asChild`: both click handlers run, classes join, both refs reach the child anchor, the child's own props stay); passes against Radix's `Slot` too | `npm run e2e -- --grep shell` 9/9 | n/a |

Sizes are `import {X} from '@monoline/react'` (Sidebar: `{Sidebar, SidebarItem}`), measured like `scripts/size.ts` (esbuild, minified, tree-shaken, React external, built dist). "Identical prop list" was checked with a throwaway type test: for each component the old Radix-derived props and the new interface have the same keys (apart from React's own `key`) and each prop's type is assignable both ways; a deliberately wrong pair fails the check. Mutation checks: dropping Avatar's cached-image check, Separator's vertical branch, Progress's `value <= max` test or AspectRatio's `position: relative` each fails at least one new test.

## Consequences

- Four fewer components on Radix; `radix-ui` is now imported by 15 component files and `utils/direction.ts`.
- Breaking: none. Differences from Radix, none of which a working consumer could rely on:
  - Avatar no longer renders Radix's separate image and fallback components; the markup is the same (`<img alt>` once loaded, else `<span role="img" aria-label>`). Radix's development-only warning about two images in one avatar is gone; Monoline's `Avatar` renders one.
  - `asChild` on Avatar threw under Radix (its `Slot` received two children); it now merges the root's props and ref onto its single child, the `<img>` or the initials `<span>`. It has no use, since `children` is not in the type; dropping it belongs with the M3 prop narrowing (ADR 0019, worker D), as does `asChild` on Progress, whose child would replace the bar's fill.
  - Sidebar's `Slot` now merges like Monoline's (see `utils/slot.tsx`): the slot's `aria-*` and `data-state` win over the child's, `aria-describedby` is not joined, and the slot's handler is skipped when the child's handler calls `preventDefault()`. In Sidebar the slot's own `aria-*` is only `aria-current`, so the one visible case is a router link child that sets its own `aria-current` while `current` is not set: Radix kept the child's value, Monoline drops it. `current` is the documented way to mark the page.
- DirectionProvider and `utils/direction.ts` stay on Radix in M3: Radix's direction context feeds the RTL arrow-key handling of the components still on Radix (tabs, toolbar, slider and others). They move when the last of those does; worker E's ADR 0021 records that.
- We own Avatar's preload and Progress's validation. The tests above were written against Radix first, so a change that breaks parity fails one.
