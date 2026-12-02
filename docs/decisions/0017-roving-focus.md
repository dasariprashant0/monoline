# 0017: Roving focus without Radix

Status: accepted (M3, 2026-12-02, after an independent review; changes applied). Tabs, Toggle, ToggleGroup, SegmentedControl and Toolbar are migrated. RadioGroup (worker A, [ADR 0016](0016-form-controls-on-native-elements.md)) uses the same helper and adds its row there.

## Context

- [ADR 0001](0001-native-dialog-and-own-floating-layer.md) kept "roving focus, collections or presence logic" on Radix. Five components remained on it for roving focus alone: Tabs, ToggleGroup, SegmentedControl (built on Radix ToggleGroup), Toolbar, and Toggle (the button ToggleGroup is made of).
- M3 rule ([MISSION.md](../MISSION.md) M3, decision 4 of the M3 shared rules): leave Radix only where the own version is **smaller (gzip) and equally accessible**, with evidence for both, and the public API does not change.
- Radix's roving focus (`radix-ui` 1.8.1: `@radix-ui/react-roving-focus`, `react-tabs`, `react-toggle-group`, `react-toolbar`, all 1.2.1) brings a collection, scoped contexts, `useId`, a controllable-state hook, `Primitive`, `Slot` and compose-refs. The behaviour itself is small: one Tab stop per group, arrows and Home/End/PageUp/PageDown move, `dir` swaps Left/Right, `orientation` picks the axis, `loop` wraps, disabled items are skipped, modified keys are ignored, nested groups stay separate.
- "Equally accessible" here means: the same roles and states (`tablist`/`tab`/`tabpanel`, `radiogroup`/`radio`, `toolbar`, `separator`; `aria-selected`, `aria-checked`, `aria-pressed`, `aria-controls`, `aria-labelledby`, `aria-orientation`), the same `data-state`, `data-disabled` and `data-orientation`, the same keyboard behaviour, every pre-existing unit and e2e test passing unchanged, and the same accessibility tree in Chrome.
- Monoline has the pieces: `useControllableState`, `utils/slot.tsx` for `asChild`, and `useDirection` from `direction-provider` (which stays on Radix in M3 and feeds the remaining Radix components).

## Options considered

### A. Keep the five on Radix

| Dimension | Assessment |
|---|---|
| Size | Tabs 9.60 KB, ToggleGroup 8.86 KB, SegmentedControl 8.94 KB, Toolbar 9.41 KB, Toggle 3.17 KB gzip, each on its own |
| Accessibility | Proven |
| API | Unchanged; the prop types are `ComponentPropsWithoutRef<typeof Radix.X>` |
| Maintenance | None on our side; Radix upgrades can change markup under us |

**Pros:** no work, no behaviour risk.
**Cons:** three quarters of each bundle is Radix plumbing; our public types are Radix's.

### B. One internal hook, `useRovingFocus`, reading the DOM (chosen)

| Dimension | Assessment |
|---|---|
| Size | 0.9 to 2.7 KB gzip per component (table below); the five together 3.73 KB against 11.26 KB |
| Accessibility | Same roles, states and keys; tested against Radix first, then against ours |
| API | Same props and ref types, now written out as our own interfaces |
| Maintenance | About 170 lines (`packages/react/src/utils/roving-focus.ts`) with 12 unit tests; RadioGroup reuses it |

The container spreads `useRovingFocus({orientation, dir, loop, select, enabled}, ref, ownHandlers)`; each item carries `data-roving-item`. On each render of the container, and on every focus move, the hook sets `tabIndex` 0 on one item and -1 on the others. The Tab stop is the item focused last while focus is inside the group; when focus leaves, it returns to the first active item (`data-state` `active`, `on` or `checked`), else stays on the last focused, else the first enabled item. An item belongs to its nearest group (a `WeakSet` of containers), so a ToggleGroup inside a Toolbar keeps its own keys. `select: true` clicks the item an arrow moves to (the radio pattern). The container's own `onKeyDown`, `onFocus` and `onBlur` run first and can `preventDefault()`.

**Pros:** small; no collection or registration step; works with `asChild` because it only reads the DOM.
So that the server HTML and the page before hydration also have one Tab stop, each item renders a first `tabIndex`: the group creates a `tabStop(active)` claim on every render and passes it through context, and `useFirstTabIndex(stop, active, disabled)` gives 0 to the first enabled active item (or the first enabled item when none is active) and -1 to the rest. The value is kept in state, so React never writes `tabIndex` again and the hook owns it after mount. SegmentedControl renders its items itself and computes the same thing directly. A `renderToString` test checks one `tabindex="0"` per group and a clean hydration. This goes beyond Radix: its server HTML for Tabs, ToggleGroup and Toolbar has no Tab stop at all (the container and every item are `tabindex="-1"`, because it counts focusable items in an effect), so before hydration a keyboard user cannot reach the group.

Items can also change without their group rendering: an item whose own state disables it, unmounts it or mounts a new one. Without help, the Tab-stop item could disable or remove itself and leave the group with no Tab stop at all, which Radix avoided by keeping its container focusable. A `MutationObserver` on the container (child list, and `disabled` / `data-disabled` attributes) re-runs the sync for those cases. When roving is turned off at runtime (`rovingFocus={false}`), the hook removes the `tabindex` it wrote and the items stop rendering their first `tabIndex`, so every item is a Tab stop again, as in Radix.

**Cons:** we own the edge cases (each has a test in `roving-focus.test.tsx` or the component's folder).

### C. React state for the Tab stop, with item registration

The Radix shape: items register in a context, the group keeps the current Tab stop in state and makes the container focusable while none is set. It needs registration effects, an entry-focus redirect and Shift+Tab handling to avoid a trap on the focusable container, and because the items register in effects, its server HTML has no Tab stop (checked with `renderToString` on Radix 1.2.1 Tabs, ToggleGroup and Toolbar). More code, and a worse result before hydration than B.

## Decision

Option B for all five, since both halves of the rule hold for each:

- Tabs, ToggleGroup and Toolbar render the same elements as Radix with `useRovingFocus` on the list, group or toolbar.
- Toggle is a native `<button aria-pressed>`; ToggleGroupItem is a Toggle with `role="radio"` and `aria-checked` in a single group, as in Radix.
- SegmentedControl uses the hook directly, not ToggleGroup, because Radix rendered its items with only the `segment` class; going through ToggleGroup would add `toggle` and `toggle-group` and pull in `slider.css` rules.
- The resolved direction comes from `useDirection(dir)` (`direction-provider`), and the root still renders `dir` (`ltr` by default) as Radix did.

### Evidence per component

| Component | Before (gzip) | After (gzip) | Props and ref | Tests | Keyboard e2e | Kept on Radix because |
|---|---|---|---|---|---|---|
| Tabs (4 parts) | 9.60 KB | 2.66 KB | every Radix prop of all four parts still type-checks, refs unchanged (`HTMLDivElement`, `HTMLButtonElement`) | 4 existing unchanged; 10 added (manual and automatic activation, loop, vertical, rtl, Tab to panel, controlled, disabled, attributes and ids, `forceMount`, refs, `asChild`), all passing against Radix and ours | `controls.test.ts` (3 tabs tests), `rtl.test.ts` tabs, `roving.test.ts` Tab stop; `npm run ax` report for tabs unchanged | n/a |
| ToggleGroup (2 parts) | 8.86 KB | 2.57 KB | single/multiple union kept with its value types; `rovingFocus`, `loop`, `orientation`, `dir`, `disabled`, `asChild`; refs unchanged | 3 existing unchanged; 6 added (single deselect, multiple order, controlled, Tab stop, vertical, rtl, Home/End, group disabled, `rovingFocus={false}`, refs), both ways | `controls.test.ts` toggle-group, `rtl.test.ts` toggle-group, `roving.test.ts` | n/a |
| SegmentedControl | 8.94 KB | 2.20 KB | same `Omit<…>` prop list, ref `HTMLDivElement` | 5 existing unchanged; 4 added (controlled, Tab stop and skip, rtl through `DirectionProvider`, disabled and ref), both ways; `block-pricing` tests unchanged | `controls.test.ts` segmented-control | n/a |
| Toolbar (4 parts) | 9.41 KB | 2.22 KB | required `aria-label` kept; every Radix prop of the four parts still type-checks; refs unchanged | 3 existing unchanged; 5 added (skip disabled, links, Home/End, Space on a link, vertical, separator orientation and `decorative`, rtl, `loop={false}`, refs, `asChild`), both ways; `rich-text-editor` tests unchanged | `roving.test.ts` toolbar | n/a |
| Toggle | 3.17 KB | 0.94 KB | identical prop list, `HTMLButtonElement` | 2 existing unchanged; 3 added (`data-state`, disabled, controlled, Space/Enter, consumer `preventDefault`, ref, `asChild`), both ways | `roving.test.ts` toggle | n/a |

Sizes are `import {X, …parts} from '@monoline/react'`, measured like `scripts/size.ts` (esbuild, minified, tree-shaken, React external, built dist). Props were compared with a throwaway type file: every Radix props object is assignable to ours, no Radix prop key is missing (React's `key` aside), and the ref types are the same.

## Consequences

- Five components and `radix-ui`'s roving-focus, tabs, toggle, toggle-group and toolbar packages leave the bundle for anyone not using another Radix component. Their prop types are ours, with a doc comment on each prop.
- DOM differences from Radix, none of them in the accessibility tree:
  - the tablist, group or toolbar no longer has `tabindex` or an inline `outline: none`; the Tab stop is the item itself (`tabindex="0"`);
  - items carry `data-roving-item` instead of `data-radix-collection-item`;
  - the initially active TabsContent no longer gets an inline `animation-duration: 0s` (Radix's guard against a mount animation; Monoline's CSS has none);
  - Shift+Tab back into a group with an active item lands on the active item, as the APG tabs pattern says, where Radix landed on the item focused last.
- Breaking: none at the type level. Types widen only by `| undefined` on optional props ([ADR 0009](0009-exact-optional-property-types.md)). SegmentedControl's `meta.json` claimed "arrow keys move and select"; they only ever moved focus, and the text now says so.
- We own the roving logic. The parity tests in each folder were written against the Radix version first, so a later change that breaks parity fails a test. Server HTML differs from Radix's: one Tab stop per group on the active (or first enabled) item, where Radix had none.
- Accepted trade-offs: the item, not the container, is the Tab stop, and Shift+Tab back into a group lands on the active item (APG); the server HTML can still have no Tab stop when the selected tab is disabled or `value` matches no tab (Radix never had one); the first-render claim is made during render through context, and Suspense with late hydration of part of a group is untested.
- `DirectionProvider` stays on Radix; it is the only Radix code these components still reach, through `useDirection`: 453 bytes of the five components' 9.4 KB minified bundle are `@radix-ui/react-direction`, the rest is Monoline's own.
