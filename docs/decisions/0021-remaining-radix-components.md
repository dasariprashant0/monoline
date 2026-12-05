# 0021: The last Radix components: Collapsible, Accordion, ScrollArea move; NavigationMenu, Toast, Slider stay

Status: accepted (M3, 2026-12-02, after an independent review; changes applied). Collapsible, Accordion and ScrollArea are migrated; NavigationMenu, Toast and Slider stay on Radix for M3. The evidence table below has one row each.

## Context

- M3 decides every component still on Radix by one rule (decision 4 of the M3 shared rules, after [ADR 0001](0001-native-dialog-and-own-floating-layer.md)): a component leaves Radix only where the own version is **smaller (gzip) and equally accessible**, both proven, with its public API unchanged. Otherwise it stays and the reason is written down. [ADR 0016](0016-form-controls-on-native-elements.md) (form controls), 0017 (roving focus) and 0018 (small primitives) cover the others; this ADR covers the last six.
- Collapsible and Accordion carry [ADR 0005](0005-find-in-page-for-closed-panels.md) and [ADR 0007](0007-until-found-panels-stay-mounted.md): closed panels stay mounted with `hidden="until-found"` where the browser supports it, and open on `beforematch` through their own trigger.
- The user decided that Toast stays on Radix in M3. Its open accessibility finding T1 (`docs/a11y-report.md`: two viewport focus proxies reported as focusable `generic` elements) was to be closed inside Radix if possible.
- NavigationMenu had a flaky unit test carried from M2 (`navigation-menu.test.tsx` "closes the panel with Escape": failed once in a full parallel run, then passed 20 of 20 alone).
- "Equally accessible" means what it meant in 0016: the same roles, states and attributes (`aria-expanded`, `aria-controls`, `aria-disabled`, `data-state`, `data-disabled`, `data-orientation`), the same keyboard behaviour, every pre-existing test passing unchanged, and new tests written first and passing against the Radix version.

## Options considered

### A. Keep all six on Radix

| Dimension | Assessment |
|---|---|
| Size | Collapsible 5.59, Accordion 9.61, NavigationMenu 13.53, Toast 12.68, ScrollArea 7.80, Slider 10.52 KB gzip each |
| Accessibility | Proven by Radix and our tests |
| API | Unchanged; prop types stay `ComponentPropsWithoutRef<typeof Radix.X>` |
| Maintenance | Radix upgrades can change markup under us |

**Pros:** no work, no risk of a gap.
**Cons:** most of each bundle is Radix plumbing (Presence, Collection, context scopes, DismissableLayer); the disclosure pair is the bulk of a page that only shows and hides text.

### B. Migrate each component that passes the rule, keep the rest (chosen)

| Dimension | Assessment |
|---|---|
| Size | Collapsible 1.77, Accordion 2.94, ScrollArea 2.85 KB gzip; the three kept components unchanged |
| Accessibility | Same attributes and keyboard; proven by tests that passed against Radix first, plus Chrome e2e |
| API | Same props and ref types, now written out in our own interfaces |
| Maintenance | About 160 lines (disclosure pair) and 300 lines (ScrollArea) that we own |

**Pros:** −15.4 KB gzip across the three; our own prop types with a doc comment on each prop.
**Cons:** we own the edge cases (find in page, height variables, scrollbar drag and wheel).

### C. Replace Accordion with native `<details name>`

| Dimension | Assessment |
|---|---|
| Size | Smallest |
| Accessibility | Good; the platform owns toggling and find in page |
| API | Breaks it: no `type="multiple"` control from one value, no Up/Down/Home/End between headers, no controlled `value`, no `h3` header; `summary` is not a `button` |
| Maintenance | Least code |

Rejected for M3 for the same reason as in ADR 0005: it changes the component and its API. Worth revisiting in a major version.

## Decision

Option B. Per component:

- **Collapsible** is a `div` root, a `button` trigger and a content `div`, holding `open`/`defaultOpen`/`onOpenChange` with `useControllableState`. The content panel (`CollapsiblePanel`, internal) is shared with AccordionContent; it keeps `useUntilFound`, so closed panels stay mounted with `hidden="until-found"` where supported and open on `beforematch`. Elsewhere it unmounts when closed, and `forceMount` keeps it mounted and shown, as in Radix.
- **Accordion** is built on that Collapsible, as Radix builds it on its own. Up/Down (Left/Right when horizontal, flipped in RTL), Home and End move between the enabled triggers of this accordion only (a nested accordion keeps its keys) and wrap. It does **not** use the shared roving-focus helper (ADR 0017): that helper makes the group a single Tab stop, and the APG accordion pattern, like Radix, keeps every header button in the Tab order. The direction comes from `useDirection` in `../direction-provider`.
- **ScrollArea** keeps a native scrolling viewport (focusable, `tabindex="0"`) and draws its own bars over it: all four `type`s (`hover`, `scroll`, `auto`, `always`) with `scrollHideDelay`, a thumb sized to the visible part and moved with the scroll position, thumb drag, track press (the thumb centre jumps to the pointer) and the wheel over a bar, with Radix's formulas. `viewportProps` keeps `nonce`, `asChild` and `disableImplicitContentElement`.
- **NavigationMenu stays on Radix.** An own version is likely about 4 to 5 KB gzip (estimate, by analogy with Tabs at 2.5 KB and ScrollArea at 2.85 KB, for roughly 300 lines), so the size half would pass. The accessibility half needs every one of these proven, and none of them has a test or e2e today: arrow keys across triggers and links in the list, hover intent with `delayDuration` and `skipDelayDuration`, Tab from a trigger into its panel although the panel renders in the shared viewport (Radix's focus proxy and `aria-owns`), Tab out of a panel's end back to the next trigger, Escape and outside pointer/focus dismissal with the `onEscapeKeyDown`, `onPointerDownOutside`, `onFocusOutside` and `onInteractOutside` callbacks on the content, `data-motion`, the viewport size variables, and links closing the menu (`onSelect`). That did not fit the M3 timebox. Plan: "replace", tests first.
- **Toast stays on Radix** (user decision). T1 is closed inside Radix: `ToastViewport` already set `tabindex="-1"` on the two focus proxies; it now also sets `aria-hidden="true"`, so they leave the accessibility tree. Radix still focuses them from code for the moment it hands Tab on to the page, and an aria-hidden element with `tabindex="-1"` is not a Tab stop, so this is not an `aria-hidden-focus` case. Plan: "replace" later (shared rules, decision 3).
- **Slider stays on Radix.** A range needs two thumbs, which one native `<input type="range">` lacks; two overlaid inputs need pointer-event workarounds and still leave `minStepsBetweenThumbs`, thumbs swapping when they cross, pressing the track to move the nearest thumb, `inverted`, vertical orientation, RTL, `onValueCommit` and one form value per thumb to rebuild. An own version would be about 3 KB gzip (estimate), so size would pass, but proving the rest was not attempted. The audit's belief holds. Plan: "refactor" (own `role="slider"` thumbs) when it is next touched.

### Evidence per component

Sizes are `import {...all parts} from '@monoline/react'`, measured like `scripts/size.ts` (esbuild, minified, tree-shaken, React external, built dist).

| Component | Before (gzip) | After (gzip) | Props and ref | Tests | Keyboard / browser e2e | Radix features an own version must match | Decision |
|---|---|---|---|---|---|---|---|
| Collapsible | 5.59 KB | 1.77 KB | Radix's props for each part are assignable to ours and no Radix prop key is missing (React `key` aside); refs `HTMLDivElement` / `HTMLButtonElement` / `HTMLDivElement`, identical | 5 existing unchanged; 8 added (attributes and `aria-controls` only while open, controlled, uncontrolled `onOpenChange`, `disabled`, `preventDefault()` in the trigger's `onClick`, `asChild` on root and trigger, refs, unmount and `forceMount` without until-found), all 13 also pass against Radix | `npm run e2e -- --grep collapsible`: Enter and Space, `aria-controls` names the shown content, closed content `hidden="until-found"`, `beforematch` opens it, height variable set | `aria-expanded`, `aria-controls` while open, `data-state`/`data-disabled` on every part, `disabled`, `asChild`, `forceMount`, until-found, `--radix-collapsible-content-height/width` | migrate |
| Accordion | 9.61 KB | 2.94 KB (0.4 KB min of it is Radix's `react-direction`, through `useDirection`) | single and multiple unions kept, every part's Radix props assignable, no key missing; refs identical | 8 existing unchanged; 11 added (h3 header, trigger `id` naming the region, `data-orientation` everywhere, every trigger a Tab stop, wrap and Home/End skipping disabled, horizontal and RTL, `DirectionProvider`, multiple, single non-collapsible `aria-disabled`, controlled single with `''` on collapse, disabled root, nested accordion, refs and `asChild`), all 19 also pass against Radix | `--grep accordion`: the 2 existing tests plus each trigger `tabIndex` 0, closed panel `hidden="until-found"`, `beforematch` opens it in single mode, height variable on the open panel | arrow keys without roving tabindex, `type`, `collapsible`, `value`/`defaultValue`/`onValueChange`, `orientation`, `dir`, `disabled`, `aria-disabled` on the open trigger when not collapsible, region named by its trigger, `--radix-accordion-content-height/width` | migrate |
| ScrollArea | 7.80 KB | 2.85 KB (0.4 KB min `react-direction`) | `ScrollAreaProps` and `viewportProps` take every Radix prop (`type`, `scrollHideDelay`, `dir`, `asChild`, `nonce`, `disableImplicitContentElement`), ref `HTMLDivElement`, identical | 8 existing unchanged; 5 added (root styles and `dir`, viewport overflow per axis plus the table box and the nonce'd style tag, `type="always"` bars, `type="scroll"` show and hide, `viewportProps.asChild`), all 13 also pass against Radix | new `--grep scroll-area` (3 tests, all also pass against Radix): bar shows on hover and hides after `scrollHideDelay`, thumb size, thumb follows scrolling, drag, track press, wheel over the bar scrolls the viewport and not the page, keyboard scrolling | focusable native viewport (the bars are not in the accessibility tree, in Radix or ours), the four types, thumb size and position, drag, track press, wheel, RTL placement | migrate |
| NavigationMenu | 13.53 KB | not built; estimate 4 to 5 KB | n/a | flaky test fixed (below); before the fix it passed 30 of 30 runs alone and 3 of 3 full runs (the flake needs a slow run); after it, 30 of 30 alone; an `it.todo` names the reopen bug for the replacement | none exists | see Decision: list keyboard, hover intent, panel Tab order across the viewport, dismissal callbacks, `data-motion`, viewport size, link `onSelect` | keep (Radix); plan "replace" |
| Toast | 12.68 KB (Toaster 13.55 KB) | unchanged | unchanged | 1 assertion added to the proxy test (both proxies `aria-hidden`) | `--grep toast` 3 of 3, one new: both proxies `tabindex=-1` and `aria-hidden`, and Tab from the last toast button leaves the region for the page; `npm run ax -- --grep toast`: toast and toaster pass with 0 known findings (was 1 each) | user decision | keep (Radix); T1 closed |
| Slider | 10.52 KB | not built; estimate about 3 KB | n/a | unchanged | unchanged | two thumbs, `minStepsBetweenThumbs`, swapping thumbs, track press, `inverted`, vertical, RTL, `onValueCommit`, form value per thumb | keep (Radix); plan "refactor" |

Each "added tests pass against Radix" claim was checked by running the new tests with the Radix source restored before the migration; each migrated component also had a mutation check (a broken behaviour made a named test fail): nested-accordion scoping, `aria-controls` while closed, the `scroll` type never going idle, and the wheel not calling `preventDefault()` (e2e).

### The NavigationMenu flake

Cause, reproduced deterministically: `user.click` sends a `pointermove` before the click, and Radix's trigger starts its hover-open timer (`delayDuration`, 200 ms) on that move. The click opens the panel at once; Escape closes it, but does not clear the pending timer, which then opens the panel again. In a slow full parallel run, Escape landed just before the 200 ms mark and the timer fired before the assertion. A throwaway test (click, Escape, wait 300 ms) showed `aria-expanded` `false` right after Escape and `true` 300 ms later; opened with Enter, or with Escape after 200 ms, it stayed closed. The test now opens the panel with the keyboard, the path Escape is for; its assertion is unchanged; 30 of 30 runs alone pass.

The same can happen to a real mouse user who clicks a trigger and presses Escape within 200 ms of the pointer arriving. It is Radix behaviour, recorded here as one more reason for the "replace" plan.

### DirectionProvider

`DirectionProvider` must keep providing Radix's Direction context while any component reads it. After this ADR, in this group: NavigationMenu and Slider read it inside Radix. Accordion and ScrollArea read it through `useDirection` from `direction-provider`, so they follow whatever the provider becomes. Outside this group, `radio-group.tsx` and `utils/direction.ts` import `Direction` from `radix-ui` directly (and tabs, toggle, toggle-group, toolbar, segmented-control, separator, progress, avatar, aspect-ratio and sidebar still import `radix-ui` on this branch). An own provider can replace Radix's only if it also renders Radix's `Direction.Provider` until NavigationMenu and Slider move.

## Consequences

- −15.4 KB gzip summed over the three components measured one by one; prop types written by us, with a doc comment per prop.
- Breaking: none. DOM differences from Radix:
  - Exit animations. Radix's `Presence` kept a closing panel or scrollbar mounted until its CSS exit animation ended; ours removes it at once. Monoline's CSS has no such animation. Where `hidden="until-found"` is supported a closed panel was already hidden at once in Radix too (`useUntilFound` sets `hidden` as soon as `data-state` changes), so only Firefox users of a consumer's own exit animation see a difference.
  - Accordion triggers no longer carry `data-radix-collection-item`.
  - The height variables are measured after unhiding an until-found panel, so they are right on its first open; on first mount an initially open panel keeps transitions and animations paused, as Radix did.
  - ScrollArea sets the viewport's overflow on the first render instead of after an effect, updates the thumb from `scroll` events instead of a `requestAnimationFrame` loop, and is now a `'use client'` file (Radix's module was one already).
- `useUntilFound` is unchanged; it is now used by Monoline's own panels, so ADR 0005 and 0007 hold as written.
- The docs site's `manualChunks` now gives React its own chunk. Without it, removing Radix from these components made Rollup put `jsx-runtime` in the `radix` chunk and React in `monoline`, the two chunks imported each other, and module-level JSX in a demo ran before `jsx-runtime` existed (every page failed with "reading 'jsxs'").
- `AccordionSingleProps`, `AccordionMultipleProps` and `ScrollAreaViewportProps` are new exported types (additive).
- With the props written by us, the variant check ([ADR 0020](0020-variant-check.md)) now sees Accordion's `orientation` reaching `data-orientation`, so `accordion-item.css` gained a rule for `horizontal` (vertical rules between items; the row layout stays the consumer's, as before). It is one rule because the CSS budget ("All components", 21 KB) had 33 bytes left: the full CSS is now 21,491 of 21,504 bytes gzip, so the next CSS change anywhere will need that budget raised. At integration the all-CSS budget was raised to 22 KB (owner approved, 2026-12-02).
