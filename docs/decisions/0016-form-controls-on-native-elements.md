# 0016: Form controls on native elements

Status: accepted (M3, 2026-12-02, after an independent review; changes applied). Switch, Label, Checkbox and RadioGroup are migrated; the evidence table below has one row each.

## Context

- [ADR 0001](0001-native-dialog-and-own-floating-layer.md) moved overlays off Radix and kept "roving focus, collections or presence logic" on it. Four form controls still import `radix-ui`: Switch, Checkbox and Label have none of those; RadioGroup has roving focus, so its row has to show that our version handles it as well.
- M3 rule ([MISSION.md](../MISSION.md) M3, decision 4 of the M3 shared rules): a component leaves Radix only where the own version is **smaller (gzip) and equally accessible**, with evidence for both, and its public API does not change.
- "Equally accessible" here means: the same role, states and attributes (`role`, `aria-checked`, `aria-required`, `data-state`, `data-disabled`), the same keyboard behaviour, the same form behaviour, and every pre-existing test passing unchanged. Radix form controls do more than their ARIA: inside a `<form>` they render a hidden "bubble" `<input type="checkbox">` that carries `name`/`value` into `FormData`, makes `required` block submit, follows form reset, and dispatches a bubbling `click` so a form's `onChange` sees the toggle. Dropping that would be an unannounced break.
- Monoline already has the pieces to rebuild these: `useControllableState`, `utils/slot.tsx` for `asChild`, `useFieldControl` and `invalidAttrs` from `field`.

## Options considered

### A. Keep the form controls on Radix

| Dimension | Assessment |
|---|---|
| Size | Switch 5.75 KB gzip on its own (Radix Switch, Slot, Primitive, compose-refs, controllable state, use-size) |
| Accessibility | Proven; Radix's form handling is careful (bubble input, reset, consumer `stopPropagation`) |
| API | Unchanged |
| Maintenance | Radix upgrades can change markup or events under us; `radix-ui` stays a dependency of the forms category |

**Pros:** no work, no risk of a behaviour gap.
**Cons:** the largest part of a Switch bundle is Radix plumbing for one `<button>`; the types are `ComponentPropsWithoutRef<typeof RadixSwitch.Root>`, which ties our public API to theirs.

### B. Native element plus a hidden checkbox, mirroring Radix (chosen)

| Dimension | Assessment |
|---|---|
| Size | Switch 3.52 KB gzip (−2.23 KB, −39%) |
| Accessibility | Same markup and attributes; native `<button>` gives Enter and Space; the hidden input is `aria-hidden` and `tabIndex={-1}`, as in Radix |
| API | Same props and ref type, now written out in our own interface |
| Maintenance | About 60 lines per control that we own, including the form edge cases |

**Pros:** smaller; our own prop types (doc comment on each); the hidden-input pattern is reused by Checkbox.
**Cons:** we own subtle form behaviour (reset, event bubbling, `form` attribute) that Radix maintained.

### C. A native `<input type="checkbox" role="switch">`

| Dimension | Assessment |
|---|---|
| Size | Smallest: no hidden input, no reset code |
| Accessibility | Good; the platform owns form submission, `required` and reset |
| API | Breaks it: the ref becomes `HTMLInputElement`, Enter no longer toggles, `data-state` on a button and the `.sw` / `.sw-thumb` markup that `checkbox.css` styles go away |
| Maintenance | Least code |

**Pros:** the platform does the form work.
**Cons:** a breaking change to ref type, keyboard, markup and CSS, which M3 does not allow without a migration path. Worth revisiting in a major version.

## Decision

Option B, per component, only where both halves of the rule hold. The component renders the same element Radix rendered (`<button type="button">` with the same role and attributes) and, while it is inside a form or has a `form` prop, a hidden `<input type="checkbox" aria-hidden tabIndex={-1}>` after the control (after it, so a wrapping `<label>` still names the control) that:

- holds `name`, `value` (default `on`), `required`, `disabled` and `form`;
- is updated through the native `checked` setter and fires a bubbling `click`, so a form's `onChange` fires once per toggle; the control's own click stops propagating so the form sees one click, not two, unless the consumer already stopped it, in which case the hidden input's click does not bubble either (as Radix's `hasConsumerStoppedPropagation`), so the form sees nothing;
- makes a `reset` of its form restore the first state, which also calls `onCheckedChange`.

`field`'s `hiddenInputs` (`type="hidden"`) is not used: a hidden input cannot be `required`, has no checked state for code that reads `form.elements[name].checked` (Settings form block does), and is always submitted.

### Evidence per component

| Component | Before (gzip) | After (gzip) | Props and ref | Tests | Keyboard e2e | Kept on Radix because |
|---|---|---|---|---|---|---|
| Switch | 5.75 KB | 3.52 KB, then 1.99 KB once Label moved | identical prop list, `HTMLButtonElement` | 4 existing unchanged; 9 added (Space, Radix attributes, controlled, `preventDefault`, submit while on, `form` attribute, disabled not submitted, `required`, reset, form `onChange`/`onClick` counts), all 13 also pass against the Radix version | `npm run e2e -- --grep switch`: Space, Enter, label click, disabled skipped, form submit and Reset | n/a |
| Label | 1.93 KB | 0.72 KB | identical prop list plus `asChild`, `HTMLLabelElement` | 9 existing unchanged (they already pinned the double-click guard); 2 added (`onMouseDown` passthrough, `asChild`), both also pass against Radix | covered through Switch and Checkbox label clicks | n/a |
| Checkbox | 6.76 KB | 2.19 KB | identical prop list, `HTMLButtonElement`; `checked: boolean \| 'indeterminate'` kept | 5 existing unchanged; 10 added (Enter does not toggle, Radix attributes and mark presence, indeterminate to checked, controlled, submit while checked and not while indeterminate, hidden input `indeterminate`, `form` attribute, disabled, `required`, reset, form `onChange`/`onClick`), all also pass against Radix; 1 more pins a fix (see Consequences) | `npm run e2e -- --grep checkbox`: Space, not Enter, label click, disabled skipped, `mixed`, form submit and Reset | n/a |
| RadioGroup | 10.83 KB | 2.83 KB | identical prop lists for `RadioGroup` (`HTMLDivElement`) and `RadioGroupItem` (`HTMLButtonElement`) | 3 existing unchanged; 13 added (Radix attributes, arrows select and wrap, Home/End, `loop={false}`, disabled skipped, horizontal and RTL, one Tab stop, Enter does nothing, controlled, submit, `required`, reset, disabled and `form`, form `onChange`/`onClick` counts, server Tab stop). 10 also pass against Radix; the 2 arrow-selection tests fail there only because Radix moves focus in a `setTimeout` that jsdom's instant keyup outruns (Chrome e2e shows Radix selects); the server Tab stop is new | `npm run e2e -- --grep radio`: arrows, wrap, horizontal, Home/End, one Tab stop, RTL, form submit, Enter, Reset | n/a |

Sizes are `import {X} from '@monoline/react'`, measured like `scripts/size.ts` (esbuild, minified, tree-shaken, React external, built dist). Before Label moved, about 4.1 KB of Switch's minified (not gzipped) code was still Radix (`react-slot`, `react-primitive`, `react-compose-refs`, `react-label`), arriving through `field` → `Label`. With Label native, Field drops from 2.22 to 1.04 KB and Form from 2.60 to 1.41 KB, and every control inside a Field gets lighter.

## Consequences

- Smaller form controls, and prop types written by us instead of inherited from Radix.
- Breaking: none. The DOM differs from Radix in small ways: Switch's thumb and Checkbox's mark wrapper are plain `<span>`s that keep `data-state` and `data-disabled`. The hidden input is not sized to the control (Radix measured it with `useSize`); it only matters for where a browser shows the `required` message.
- `asChild` is kept because it type-checks today. It has no real use: on Switch it moves the control's props onto the thumb; on an unchecked Checkbox there is no mark to receive them, so only the hidden input renders and Monoline's `asChild` warning is logged. ADR 0019 deprecates Switch `asChild`; Checkbox `asChild` goes with the same narrowing.
- Identical props were checked as in ADR 0018: a throwaway type test asserts that every key of the Radix props type is assignable to ours, and fails on a deliberately wrong pair.
- A hidden input that mounts late (the `form` prop set after the user toggled) starts from the first state, not the current one, until the next toggle; Radix used the state at the moment the input mounted. Accepted: no consumer sets `form` late, and the next toggle corrects it.
- We now own the hidden-input behaviour. The unit tests in each component's folder pin it, and they were written to pass against Radix first, so a later change that breaks parity fails a test.
- Label keeps one Radix quirk on purpose: a mouse down on a control inside the label does not call the label's own `onMouseDown`.
- Fixed on the way, each pinned by a test that fails on the old code: an uncontrolled `defaultChecked="indeterminate"` Checkbox now shows the dash, not the tick; inside a required `Field`, Switch, Checkbox and the Select trigger now set `aria-required` (and the hidden input's `required`), and a caller's `aria-describedby` joins the Field's hint and error instead of replacing them, as Input and Textarea already did.
- RadioGroup moves between radios with the shared roving-focus helper (ADR 0017) with `select: true`, and reads the direction from Radix's `DirectionProvider`, which stays on Radix in M3. Differences from Radix, all deliberate: the group `<div>` is no longer focusable itself (Radix gave it `tabindex` and `outline: none` and forwarded focus to an item; the items carry the Tab stop instead), and the server HTML now has one Tab stop, the checked radio or else the first enabled one (none when `value` matches no item, as with Radix) (through the shared `tabStop` and `useFirstTabIndex`, so wrapped items count too), where Radix's had none until hydration. The item's `checked` and `required` props are kept in the type but ignored, as they in effect were in Radix (the group's value and `required` decide).
- Radix's bubble inputs keep a programmatic change (form reset, a new controlled value) from reaching a form's `onClick`. RadioGroup mirrors that for the radio that lost the choice; Switch and Checkbox still let that click through. No test or consumer depends on it.
- The hidden-input code is now in three components (Switch, Checkbox, RadioGroup), about 25 lines each. Its natural home is `field`, next to `hiddenInputs`; moving it there is a follow-up for the `field` owner.
