# 0020: Variant check: every styling value has a selector, read from the component source

Status: accepted (M3, 2026-12-02, after an independent review; changes applied). Revised the same day after an independent Skeptic review (accept with changes): boolean unions, a checked-in behaviour list, ThemeProvider against the token CSS, props from `src/utils`, measured timings, two more tests.

## Context

- [ADR 0015](0015-styling-approach.md) kept plain CSS. Its one cost: a value added to a prop union (`variant?: 'solid' | 'line' | 'new'`) with no CSS still passes `tsc` and renders unstyled. Its action item 1 asks for a check in `npm run check`, from the prototype `examples/styling-poc/scripts/variant-check.ts` (a regex over one kit file and a hand-written table of type, prop, base class and default).
- Monoline has 136 component folders. 44 components have a string-literal union prop (a `boolean` member allowed), 59 props in all: 46 reach CSS and 13 do not (`verified: node packages/react/scripts/check-variants.ts`). They reach CSS in four ways, not one convention:
  - a template class: `cx('btn', \`btn-${variant}\`)`, often guarded (`size !== 'md' && \`input-${size}\``), and the prefix is not always the folder name (Select, NativeSelect, DatePicker use `.input-sm`);
  - a `data-*` attribute, sometimes named after another prop (`data-variant={tone}` on menu items, `data-size={size !== 'md' ? size : undefined}`, `data-border` for Box's `boolean | 'top' | ...`);
  - an explicit class per value: `variant === 'block' && 'skeleton-block'`, or through a const (`const horizontal = orientation === 'horizontal'`, then `horizontal && 'sortable-list-horizontal'`);
  - an attribute set in an effect: ThemeProvider's `root.setAttribute('data-accent', look.accent)`, styled by the token stylesheets (`tokens.css`, `accents.css`, `options.css`), which its `meta.json` does not list.
- The other 13 are behaviour, not style: chart `curve` and `orientation` (SVG geometry), popover and tooltip `side` (placed by the floating layer at runtime), `selectionMode`, `dir` and the rest, each with a reason in the script.
- Some unions are declared in `src/utils` (chart `curve` in `utils/chart-series.tsx`) and inherited by components.
- `typescript` is already a devDependency, and `packages/react/scripts/props-extract.ts` builds a checker program over the components for the registry.

## Options

| | A. Prototype convention | B. Read the hook from the source (chosen) | C. Render every value |
|---|---|---|---|
| How | Prop name → `.<base>-<value>`, base class from `meta.json` or a table | Checker reads the unions; the AST of the same folder gives the hook per prop; regex looks for that selector in the `meta.json` `css` files | Render each component with each value in jsdom, collect `className` and `data-*`, match against the CSS |
| Covers today | Template classes only; data attributes, explicit classes and odd prefixes need a hand table (about 20 rows) that drifts | All four forms above; 153 values of 46 props | Everything, including lookup tables |
| Misses | Any form outside the convention, silently | A hook written another way (lookup object, a class built in another folder); it fails for `variant`/`size`/`tone` and lands as an unlisted behaviour prop otherwise, which also fails | Compound parts that need a provider, portal or open state to render |
| Code | ~40 lines + table | ~300 lines with its two lists, a 5-case test | A render harness per compound component; slow |
| Run time | <1 s | 1.1 to 1.4 s, plus 3.1 to 3.7 s for its test (below) | many seconds |

Typed styling tools (Vanilla Extract, Panda) would give the same guarantee from `tsc`, and ADR 0015 already rejected them.

## Decision

Option B, as `packages/react/scripts/check-variants.ts`, run by `npm run check` through `npm run check:variants -w @monoline/react` (the check, then its test).

- **Which props:** every prop in an exported `*Props` whose type, without `undefined`, `null` and `boolean` members, is a union of string literals (two or more members in all). The component folder must declare it, or it comes from `src/utils` (checked in each component that inherits it, with the util file added to the sources the hooks are read from). An inherited component prop (IconButton's `variant`) is checked where it is declared.
- **Hooks read:** template class prefix, `data-*` JSX attribute whose expression mentions the prop, `prop === 'v' && 'class'` (directly or through a const), and `x.setAttribute('data-<prop>', ...)`.
- **Stylesheets:** the component's `meta.json` `css`, plus `EXTRA_CSS` in the script for styling that lives elsewhere (ThemeProvider: `tokens.css`, `accents.css`, `options.css`).
- **Base class:** not guessed. The expected selector comes from the hook itself: the template prefix (`btn-`), the attribute name (`data-tone`), or the explicit class list. A value passes if every class of one hook is in the stylesheets.
- **Defaults:** a value equal to the destructuring default may have no rule (the base class styles it), unless the source names a class for that value explicitly.
- **No hook:** `variant`, `size` and `tone` with no hook fail (a lookup table the check cannot read is the likely reason). Any other union prop with no hook must be in `BEHAVIOUR`, a checked-in list with a reason per entry (13 today). A prop new to it fails, so a styling prop whose hook becomes unreadable cannot pass silently; an entry no longer found fails too.
- **Exceptions:** `EXCEPTIONS`, one entry per real miss (component, prop, value, CSS file, owner to fix) or false positive (with the reason). An entry that no longer misses fails. Today: 0 real misses, 1 false positive (DropdownMenu `checked="indeterminate"`: a state shown by a dash glyph, needing no rule).
- **Proof it fails** (`check-variants.test.ts`): removing `.btn-ghost`, `[data-tone="warning"]`, `[data-border="top"]` and `[data-accent="rose"]` reports exactly those four values; listing them as exceptions passes; a stale exception fails; a prop added to the behaviour result or a stale `BEHAVIOUR` entry fails; `judge()` turns a `variant` with no hook into a miss and an `orientation` with no hook into behaviour; and the CLI, run with `--css <copy of packages/css/src>` whose `02-buttons.css` lacks `.btn-ghost`, exits 1 and names `button.variant="ghost"`.
- **Measured** on 2026-11-26 in this worktree, machine otherwise idle: `node packages/react/scripts/check-variants.ts` 1.10, 1.23, 1.38 s; `node --test packages/react/scripts/check-variants.test.ts` 3.14, 3.72 s; `npm run check:variants -w @monoline/react` 4.99, 5.29 s (`/usr/bin/time -p`). The Skeptic measured 3.4 s and 4.2 s for the first two under a busier machine.

## Consequences

- A new union value without CSS fails `npm run check` with the component, value, expected selector and stylesheet. So does a new union prop that reaches no hook, until it is given one or a written reason.
- Accepted trade-offs:
  - The match is textual: `.btn-ghost` anywhere in the listed files counts, including inside `:not()`, under another block or in a hover rule. Deleting `.btn-ghost`'s main rule still passes while its hover rule keeps the string. It proves a selector exists, not that it looks right.
  - `destructuringDefaults` keeps the last default per prop name in a file, so two components in one file with different defaults for the same prop name share one.
  - Hooks are keyed by prop name per folder: two parts in one folder with a same-named union prop share the hooks found for that name.
  - A hook built in another component folder is not seen; the prop then needs a `BEHAVIOUR` reason or a hook of its own.
- `meta.json` `css` becomes load-bearing for styling: a selector in a stylesheet the component does not list does not count, unless `EXTRA_CSS` names it.
- AGENTS.md's component standard names the hook forms, so new components stay readable by the check.

## Action items

1. [ ] Lead: add the 0020 row to `docs/decisions/README.md`, and mark ADR 0015 action item 1 done.
2. [ ] If a component adds a lookup table for `variant`, `size` or `tone`, rewrite it as a template class or `data-*` attribute rather than teaching the check the table.
