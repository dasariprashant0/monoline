# 0019: Required handlers for always-rendered controls, and required accessible names

Status: accepted (M3, 2026-12-02, after an independent review; changes applied).

## Context

- M3 asks to narrow prop types from live call sites, require handlers for always-rendered affordances, and make icon-only labels required at the type level ([MISSION.md](../MISSION.md) M3). The user decided both rules on 2026-11-26: the handler becomes required in the type, and a missing handler at runtime hides the control; an icon-only control requires `aria-label` or `aria-labelledby` in its type, runtime unchanged.
- **Handlers.** 46 component files call an optional handler with `?.()` (120 calls), and NotificationCenter and Tag also pass one straight to `onClick`. Classified one by one (a file can fall in more than one group):
  - forwarding a consumer's own DOM handler (`onClick?.(e)`, `onKeyDown?.(e)`, pointer, focus, scroll and native submit events, and a menu item's own `onSelect(event)`): 25 files; not an affordance;
  - notifying a state change the component already keeps (`onValueChange`, `onOpenChange`, `onSortChange`, `onStepChange`, `onComplete`, `onCopied` and the rest): 27 files; the control works without it;
  - a control that renders only when its handler is passed: Tag's remove button (`{onRemove && ...}`); fine;
  - a control that still works without it: Tour's last-step button closes the tour (`onFinish`), Form posts natively without `onSubmit`; fine;
  - **a control that always renders and does nothing without its handler: 8 handlers in 6 components** (table below);
  - OverflowList lists hidden items without `onSelect` as menu items in its "+N" menu. Its documented use is display-only (`items={tags.map(...)}` with no `onSelect`), so requiring the handler would break that use; the fix is a rendering decision (a plain list when no item has `onSelect`), left open.
- **Live call sites.** Every non-test call site in the repo passes the handlers: `apps/docs/src/shell/Search.tsx` (Command items), `examples/dashboard` (Command items), `examples/landing` (BlockPricing). The demos did not: Command's and AppShell's palette items, the login, signup and settings blocks and the pricing demo rendered inert controls on the docs site.
- **Names.** 15 files required a name in the type; 13 accepted only `aria-label`, 2 (DataGrid, RichTextEditor) either `aria-label` or `aria-labelledby`. Every other icon-only control found outside the folders being migrated off Radix already has a default name (`CopyButton` "Copy", `Spinner` "Loading", `ResizableHandle` "Resize panels", `ColorPicker` "Colour", NotificationCenter's bell). 8 components that can render with no visible text have no requirement yet; all are in folders other M3 workers are migrating off Radix (listed under action items).
- **No-op props.** Switch's `asChild` type-checks but renders the switch's props onto a `Slot` around the thumb since the native rewrite (ADR 0016): nothing a consumer wants. A scan for props declared in a `*Props` type and never read found none (its two hits, AreaChart `stacked`/`showPoints` and LineChart `showPoints`, are passed through to `SeriesChart`). It missed one that is destructured and dropped: SelectContent `position` (`position: _p`), found later through the variant check's behaviour list.

## Options

### Handlers

| | A. Required in the type, control hidden when missing (chosen, user decision) | B. Optional, control hidden when missing | C. Required, control disabled when missing |
|---|---|---|---|
| TypeScript caller | Fails to compile until the handler is passed | Compiles; the control silently disappears | Fails to compile |
| JavaScript caller | Control not rendered | Control not rendered | Disabled control, still inert |
| Breaking | Types | Runtime only | Types |

B hides the mistake from the people the type system could tell; C keeps an inert control on screen.

### Names

| | A. Required union `aria-label` \| `aria-labelledby` (chosen, user decision) | B. `aria-label` required, as before | C. Optional, dev-mode warning |
|---|---|---|---|
| Visible heading names the control | `aria-labelledby` works | Must repeat the text in `aria-label` | Works |
| Missing name | `tsc` error | `tsc` error | Console warning, ships |

## Decision

1. A control a component always renders takes its handler as a required prop. At runtime, a missing handler (a JavaScript caller, a cast) means the control is not rendered. The guard is `typeof onX === 'function' && ...`, because `tsc` rejects a bare `onX && ...` on a required function (TS2774) unless the branch calls it.
2. An icon-only control, or one with no visible text of its own, requires `aria-label` or `aria-labelledby` in its type, as a local union (DataGrid's shape). Runtime is unchanged.
3. A prop that type-checks but does nothing useful is marked `@deprecated` in its doc comment and removed at 1.0.

### Changed props

Handlers (before: optional; after: required):

| Component | Prop | Before | After | Runtime when missing |
|---|---|---|---|---|
| NotificationCenter | `onMarkRead` | `((id: string) => void) \| undefined`, optional | `(id: string) => void` | no "Mark read" buttons |
| NotificationCenter | `onMarkAllRead` | `(() => void) \| undefined`, optional | `() => void` | no "Mark all read" button |
| NotificationCenter | `onClear` | `(() => void) \| undefined`, optional | `() => void` | no "Clear all" button |
| BlockLogin | `onSubmit` | `((values: LoginValues) => void) \| undefined`, optional | `(values: LoginValues) => void` | no submit button |
| BlockSignup | `onSubmit` | `((values: SignupValues) => void) \| undefined`, optional | `(values: SignupValues) => void` | no submit button |
| BlockSettingsForm | `onSubmit` | `((values: Record<string, string \| boolean>) => void) \| undefined`, optional | `(values: Record<string, string \| boolean>) => void` | no save button (reset stays) |
| Command (`CommandItem`) | `onSelect` | `(() => void) \| undefined`, optional | `() => void` | item not listed |
| BlockPricing | `onSelect` | `((tier, interval) => void) \| undefined`, optional | required, unless every tier has `href`: `{tiers: PricingTier[]; onSelect: (tier, interval) => void} \| {tiers: (PricingTier & {href: string})[]; onSelect?: undefined}` | no button for a tier without `href` |

`BlockPricingProps` is now a type alias (base interface plus that union); the link-only form keeps working without a handler, because a pricing table that only links out is a real use.

Names (before: `'aria-label': string`; after: `{'aria-label': string; 'aria-labelledby'?: string | undefined} | {'aria-label'?: string | undefined; 'aria-labelledby': string}`), and the props become a type alias `XBase & Name`:

Tree, SortableList, Rating, OtpInput, Carousel, AvatarGroup, VirtualList, IconButton, ButtonGroup. Carousel names its slide track "Slides" when it has only `aria-labelledby` (it built "`<label>` slides" from `aria-label`).

Deprecated (changes in worker A's folders, listed for the lead):

- Switch `asChild`: `/** @deprecated Does nothing useful since Switch renders a native button (ADR 0016); removed in 1.0. */`.
- SelectContent `position` (`select/select.tsx:186`): accepted and ignored (`position: _p`); `/** @deprecated Ignored: the list is always positioned against the trigger. Removed in 1.0. */`. Found by the variant check's behaviour list after review.

## Deprecation path

- **0.x, next minor:** the types break as listed (semver allows breaking changes in a 0.x minor). The CHANGELOG lists them under "Breaking (types)".
- **Runtime, handlers:** a JavaScript caller that omits a handler gets no control instead of an inert one. Nothing throws.
- **Runtime, names:** unchanged; every call that rendered before renders the same.
- **Deprecated props:** keep working (or doing nothing) until 1.0, then are removed with a CHANGELOG line.

## Consequences

- A TypeScript consumer who omitted one of the 8 handlers gets a compile error naming the prop, and an inert button disappears from their UI.
- The name widening is additive for JSX: every element that compiled before still compiles, and `aria-labelledby` now works where a visible heading already names the control. It is breaking for type code: an `interface` can no longer `extend` the 9 props types (a union is not an object type), and `Partial<XProps>` makes both name props optional (the VirtualList test helper now omits them, as the DataGrid helper does since ADR 0009). No code in the repo extends them.
- The docs props tables and the registry list `aria-label` and `aria-labelledby` as optional for those components, as they already did for DataGrid: the extractor reads the union's common properties, and each is optional in one branch. The `aria-label` doc comment says it is required unless `aria-labelledby` is set. The registry, `llms*.txt` and the VS Code snippets are regenerated.
- Demos pass real handlers and show what ran in a `role="status"` line, so the docs site has no inert palette items or submit buttons.
- AGENTS.md's component standard states both rules and the `typeof` guard; its "Today" counts are updated.

## Action items

1. [x] Lead: CHANGELOG lines (below) and the decisions README row.
2. [x] Lead (at integration): add the `@deprecated` lines above to Switch `asChild` (`switch/switch.tsx:29`) and SelectContent `position` (`select/select.tsx:186`).
3. [x] Owners, widen `'aria-label': string` to the union: `segmented-control/segmented-control.tsx:26`, `progress/progress.tsx:7`, `toolbar/toolbar.tsx:21`, `slider/slider.tsx:14`.
4. [x] Owners, add a type-level name where there is no visible text: Checkbox (`checkbox/checkbox.tsx:9`), Switch (`switch/switch.tsx:31`) and RadioGroupItem (`radio-group/radio-group.tsx:15`) as `{label: ReactNode} | Name`; RadioGroup (`radio-group/radio-group.tsx:6`), TabsList (`tabs/tabs.tsx:15`) and ToggleGroup (`toggle-group/toggle-group.tsx:9`) require `Name`; Toggle and ToggleGroupItem need a rule for icon-only children (`{children: string} | ({children?: ReactNode} & Name)` is one option).
   Done at integration (2026-12-05) except for four components, at the owner's decision: Checkbox, Switch, RadioGroupItem and RadioGroup keep the name optional. A surrounding `Field` or `<label htmlFor>` names the first three, and a `Fieldset` legend groups RadioGroup, as the docs show (`apps/docs/src/forms-snippets.ts`). The type cannot see either, so requiring a name would reject correct code. TabsList and ToggleGroup require `Name`. Toggle and ToggleGroupItem take `{children: string | number}`, an icon with `Name`, or `asChild` (the child brings its own name).
5. [ ] OverflowList: decide how to show hidden items that have no `onSelect` (plain list rather than menu items).

## CHANGELOG lines

Breaking (types):

- NotificationCenter: `onMarkRead`, `onMarkAllRead` and `onClear` are required. Without one at runtime, its button is not rendered.
- BlockLogin, BlockSignup and BlockSettingsForm: `onSubmit` is required. Without it at runtime, the submit button is not rendered.
- Command: every item's `onSelect` is required. Items without it at runtime are not listed.
- BlockPricing: `onSelect` is required unless every tier has `href`. A tier with neither renders no button.
- Tree, SortableList, Rating, OtpInput, Carousel, AvatarGroup, VirtualList, IconButton and ButtonGroup accept `aria-labelledby` in place of `aria-label`; one of the two is required. Their props types are now type aliases, so an `interface` cannot extend them.

Deprecated:

- Switch `asChild` does nothing useful since Switch renders a native button; it will be removed in 1.0.
- SelectContent `position` is ignored (the list is always positioned against the trigger); it will be removed in 1.0.
