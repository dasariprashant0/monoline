# 0020: Variant check: every styling value has a selector, read from the component source

Status: proposed (M3, 2026-11-26).

## Context

- [ADR 0015](0015-styling-approach.md) kept plain CSS. Its one cost: a value added to a prop union (`variant?: 'solid' | 'line' | 'new'`) with no CSS still passes `tsc` and renders unstyled. Its action item 1 asks for a check in `npm run check`, from the prototype `examples/styling-poc/scripts/variant-check.ts` (a regex over one kit file and a hand-written table of type, prop, base class and default).
- Monoline has 136 component folders. A survey of exported `*Props` with string-literal union props found 55 such props in 41 components (`verified: node packages/react/scripts/check-variants.ts`, 39 styled plus 16 behavioural). They reach CSS in three ways, not one convention:
  - a template class: `cx('btn', \`btn-${variant}\`)`, often guarded (`size !== 'md' && \`input-${size}\``), and the prefix is not always the folder name (Select, NativeSelect, DatePicker use `.input-sm`);
  - a `data-*` attribute, sometimes named after another prop (`data-variant={tone}` on menu items, `data-size={size !== 'md' ? size : undefined}`);
  - an explicit class per value: `variant === 'block' && 'skeleton-block'`, or through a const (`const horizontal = orientation === 'horizontal'`, then `horizontal && 'sortable-list-horizontal'`).
- Other union props are behaviour, not style: `type`, `dir`, `selectionMode`, popover and tooltip `side` (placed by the floating layer at runtime), `theme`, `accent` and the rest of ThemeProvider.
- `typescript` is already a devDependency, and `packages/react/scripts/props-extract.ts` builds a checker program over the components for the registry.

## Options

| | A. Prototype convention | B. Read the hook from the source (chosen) | C. Render every value |
|---|---|---|---|
| How | Prop name → `.<base>-<value>`, base class from `meta.json` or a table | Checker reads the unions; the AST of the same folder gives the hook per prop; regex looks for that selector in the `meta.json` `css` files | Render each component with each value in jsdom, collect `className` and `data-*`, match against the CSS |
| Covers today | Template classes only; data attributes, explicit classes and odd prefixes need a hand table (about 20 rows) that drifts | All three forms above; 125 values of 39 props | Everything, including lookup tables and runtime attributes |
| Misses | Any form outside the convention, silently | Hooks set imperatively, in another folder, or through a lookup table; `variant`/`size`/`tone` with no hook seen fails, so those surface | Compound parts that need a provider, portal or open state to render |
| Code | ~40 lines + table | ~170 lines, one test | A render harness per compound component; slow |
| Run time | <1 s | ~1 s (plus ~2 s for its test) | many seconds |

Typed styling tools (Vanilla Extract, Panda) would give the same guarantee from `tsc`, and ADR 0015 already rejected them.

## Decision

Option B, as `packages/react/scripts/check-variants.ts`, run by `npm run check` through `npm run check:variants -w @monoline/react` (the check, then its test).

- **Which props:** every prop a component folder declares in an exported `*Props` whose type, without `undefined`, is a union of two or more string literals. Inherited props (IconButton's `variant`) are checked where they are declared.
- **Which are styling props:** those whose value reaches a hook in the folder's source. `variant`, `size` and `tone` are always styling props: one with no hook fails, because a lookup table the check cannot read is the likely reason. The rest with no hook are listed as behaviour in the output on every run (16 today), so nothing is skipped silently.
- **Base class:** not guessed. The expected selector comes from the hook itself: the template prefix (`btn-`), the attribute name (`data-tone`), or the explicit class list. A value passes if every class of one hook is in the stylesheets.
- **Defaults:** a value equal to the destructuring default may have no rule (the base class styles it), unless the source names a class for that value explicitly.
- **Exceptions:** `EXCEPTIONS` in the script, one entry per real miss (component, prop, value, CSS file, owner to fix) or false positive (with the reason). An entry that no longer misses fails the check, so the list only shrinks. It is empty today: the first run found no misses.
- **Proof it fails:** `check-variants.test.ts` replaces `.btn-ghost` and `[data-tone="warning"]` in the stylesheets it reads and asserts that the check reports exactly `button.variant="ghost"` and `alert.tone="warning"`; listing them as exceptions passes, and a stale exception fails.

## Consequences

- A new union value without CSS fails `npm run check` with the component, value, expected selector and stylesheet.
- The match is textual: `.btn-ghost` anywhere in the listed files counts, including inside `:not()` or under another block. It proves a rule exists, not that it looks right.
- A hook written another way (a lookup object, `setAttribute`, a class built in another folder) is not seen. For `variant`, `size` and `tone` that fails loudly; for other props it moves them to the behaviour list, which the output prints. Popover and tooltip `side` are there for that reason: the floating layer sets placement at runtime.
- `meta.json` `css` becomes load-bearing for styling: a selector in a stylesheet the component does not list does not count.
- AGENTS.md's component standard names the three hook forms, so new components stay readable by the check.

## Action items

1. [ ] Lead: add the 0020 row to `docs/decisions/README.md`, and mark ADR 0015 action item 1 done.
2. [ ] If a component adds a lookup table for `variant`, `size` or `tone`, rewrite it as a template class or `data-*` attribute rather than teaching the check the table.
