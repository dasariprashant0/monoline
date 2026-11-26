# 0016: Form controls on native elements

Status: proposed (M3, 2026-11-26). Switch is migrated; Checkbox, RadioGroup and Label will be added as rows to the evidence table below, each with its own numbers, before this is accepted.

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
- is updated through the native `checked` setter and fires a bubbling `click`, so a form's `onChange` fires once per toggle; the control's own click stops propagating so the form sees one click, not two, unless the consumer already stopped it;
- makes a `reset` of its form restore the first state, which also calls `onCheckedChange`.

`field`'s `hiddenInputs` (`type="hidden"`) is not used: a hidden input cannot be `required`, has no checked state for code that reads `form.elements[name].checked` (Settings form block does), and is always submitted.

### Evidence per component

| Component | Before (gzip) | After (gzip) | Props and ref | Tests | Keyboard e2e | Kept on Radix because |
|---|---|---|---|---|---|---|
| Switch | 5.75 KB | 3.52 KB | identical prop list, `HTMLButtonElement` | 4 existing unchanged; 9 added (Space, Radix attributes, controlled, `preventDefault`, submit while on, `form` attribute, disabled not submitted, `required`, reset, form `onChange`/`onClick` counts), all 13 also pass against the Radix version | `npm run e2e -- --grep switch`: Space, Enter, label click, disabled skipped, form submit and Reset | n/a |

Sizes are `import {X} from '@monoline/react'`, measured like `scripts/size.ts` (esbuild, minified, tree-shaken, React external, built dist). Of Switch's 3.52 KB, about 4.1 KB of the minified (not gzipped) code is still Radix (`react-slot`, `react-primitive`, `react-compose-refs`, `react-label`), which arrives through `field` → `Label`; it goes when Label moves.

## Consequences

- Smaller form controls, and prop types written by us instead of inherited from Radix.
- Breaking: none. The DOM differs from Radix in one place: the thumb is a plain `<span>` that keeps `data-state` and `data-disabled`. The hidden input is not sized to the control (Radix measured it with `useSize`); it only matters for where a browser shows the `required` message.
- `asChild` is kept because it type-checks today, and it behaves as it did: with no children allowed, it moves the switch's props onto the thumb. It has no real use; dropping it from the type belongs with the M3 prop narrowing (ADR 0019).
- We now own the hidden-input behaviour. The unit tests in each component's folder pin it, and they were written to pass against Radix first, so a later change that breaks parity fails a test.
- Known gaps kept from before, not introduced here: Switch inside a `Field` takes the Field's id, `aria-invalid` and `aria-describedby`, but not its `required`, and a caller's `aria-describedby` replaces the Field's instead of joining it.
