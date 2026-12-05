// Variant check (run by `npm run check`, ADR 0020). For every component, each value of a string-literal union prop
// (a `boolean` member is ignored) that the component turns into a CSS hook must have a selector in the stylesheets
// its meta.json `css` lists (plus EXTRA_CSS). The hook is read from the source, so there is no naming convention:
//   className={cx('btn', `btn-${variant}`)}        -> value v needs `.btn-v`
//   data-tone={tone}  (or data-size={size !== 'md' ? size : undefined})  -> `[data-tone="v"]`
//   root.setAttribute('data-accent', ...) for prop `accent`              -> `[data-accent="v"]`
//   variant === 'block' && 'skeleton-block'          -> `.skeleton-block` for that one value
// Props inherited from src/utils are checked in each component that uses them. A default value may have no rule of its
// own: the base class styles it. `variant`, `size` and `tone` with no hook fail; any other union prop with no hook must
// be listed in BEHAVIOUR with a reason. Known misses and false positives live in EXCEPTIONS. A list entry that no
// longer applies fails too, so both lists only shrink. Usage: node scripts/check-variants.ts [--css <packages/css/src copy>]
import ts from 'typescript';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pkgRoot, readMeta, repoRoot, units} from './lib.ts';
import {createProgram, destructuringDefaults} from './props-extract.ts';

type Exception = {component: string; prop: string; value: string; css: string; owner: string; reason: string};

// Each entry is a real miss (CSS to add, owner named) or a false positive (reason given). Remove an entry once fixed.
export const EXCEPTIONS: Exception[] = [
  {
    component: 'dropdown-menu',
    prop: 'checked',
    value: 'indeterminate',
    css: '17-dropdown-menu.css',
    owner: 'none (false positive)',
    reason: 'A state, not a variant: the indicator shows a dash glyph; data-state="indeterminate" needs no rule.',
  },
];

// Union props that reach no class or data attribute, each with the reason it needs no selector. A prop new to this
// list (a styling hook the check can no longer read, such as a lookup table) fails, and so does an entry that left it.
export const BEHAVIOUR: Record<string, string> = {
  'area-chart.curve': 'Picks the SVG path shape (straight or stepped); no CSS involved.',
  'line-chart.curve': 'Picks the SVG path shape (straight or stepped); no CSS involved.',
  'bar-chart.orientation': 'Lays the bars out in SVG coordinates; no CSS involved.',
  'block-pricing.defaultInterval': 'Starting state of the billing switch.',
  'code-block.language': 'Picks the highlighter grammar; no per-language CSS.',
  'data-grid.selectionMode': 'Keyboard and aria-selected behaviour.',
  'direction-provider.dir': 'Reading direction, passed through context.',
  'popover.side': 'Placement, computed by the floating layer at runtime.',
  'popover.align': 'Placement, computed by the floating layer at runtime.',
  'tooltip.side': 'Placement, computed by the floating layer at runtime.',
  'scroll-area.orientation': 'Chooses which scrollbars render.',
  'select.position': 'Accepted and ignored, kept for compatibility (ADR 0019 deprecates it).',
  'theme-provider.dir': 'Sets the native dir attribute on <html>, not a styling hook.',
  // Off Radix in M3 (ADRs 0016, 0017, 0021): these unions are now Monoline's own, so the check sees them.
  'accordion.dir': 'Reading direction for arrow keys; the native dir attribute.',
  'accordion.type': 'Single or multiple open items: state logic only.',
  'checkbox.checked': 'State, styled through the computed data-state (checkbox.css has [data-state="indeterminate"]).',
  'checkbox.defaultChecked': 'Starting state, styled through the computed data-state like checked.',
  'radio-group.dir': 'Reading direction for arrow keys; the native dir attribute.',
  'scroll-area.type': 'When the scrollbars show (hover, scroll, auto, always): timer logic.',
  'scroll-area.dir': 'Reading direction; the native dir attribute.',
  'segmented-control.orientation':
    'Arrow-key axis for roving focus. No vertical layout yet: on the migration plan (docs/audit), CSS budget full.',
  'tabs.dir': 'Reading direction for arrow keys; the native dir attribute.',
  'tabs.activationMode': 'Whether focus selects a tab: keyboard behaviour.',
  'toggle-group.dir': 'Reading direction for arrow keys; the native dir attribute.',
  'toggle-group.type': 'Single or multiple pressed items: state logic only.',
  'toolbar.dir': 'Reading direction for arrow keys; the native dir attribute.',
};

const STYLING_PROPS = new Set(['variant', 'size', 'tone']);
const cssRoot = join(repoRoot, 'packages', 'css', 'src');
const utilsDir = join(pkgRoot, 'src', 'utils');
// Stylesheets a component styles through that its meta.json `css` does not list (paths relative to components/).
const EXTRA_CSS: Record<string, string[]> = {
  // ThemeProvider writes data-theme, data-accent... on <html>; the token stylesheets hold those selectors.
  'theme-provider': ['../tokens.css', '../accents.css', '../options.css'],
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Hook =
  | {kind: 'class'; prefix: string}
  | {kind: 'attr'; name: string}
  | {kind: 'explicit'; value: string; classes: string[]};
export type Miss = {component: string; prop: string; value: string; css: string; expected: string};
export type Result = {misses: Miss[]; checked: number; values: number; behaviour: string[]};
export type {Hook};

/** Is `n` a read of the local variable `name` (not `x.name`)? */
const isRef = (n: ts.Node, name: string) =>
  ts.isIdentifier(n) && n.text === name && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n);
const mentions = (n: ts.Node, name: string): boolean =>
  isRef(n, name) || !!ts.forEachChild(n, (c) => mentions(c, name) || undefined);

/** The CSS hooks the source gives prop `name`. */
function hooksFor(sources: ts.SourceFile[], name: string) {
  const hooks: Hook[] = [];
  // `prop === 'v'`, or a const that holds it (`const horizontal = orientation === 'horizontal'`): the value it tests.
  const aliases = new Map<string, string>();
  const tested = (e: ts.Expression) =>
    ts.isBinaryExpression(e) &&
    e.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
    isRef(e.left, name) &&
    ts.isStringLiteral(e.right)
      ? e.right.text
      : ts.isIdentifier(e)
        ? aliases.get(e.text)
        : undefined;
  const collect = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const v = tested(n.initializer);
      if (v) aliases.set(n.name.text, v);
    }
    ts.forEachChild(n, collect);
  };
  for (const sf of sources) collect(sf);
  const visit = (n: ts.Node) => {
    // `btn-${variant}` or `heading-${size ?? defaults[level]}`: the text before the span is the class prefix.
    if (ts.isTemplateExpression(n)) {
      let before = n.head.text;
      for (const span of n.templateSpans) {
        const prefix = before.match(/(?:^|\s)([\w-]+-)$/)?.[1];
        const left = ts.isBinaryExpression(span.expression) ? span.expression.left : span.expression;
        if (prefix && isRef(left, name) && /^(\s|$)/.test(span.literal.text)) hooks.push({kind: 'class', prefix});
        before = span.literal.text;
      }
    }
    // data-tone={tone}, data-size={size !== 'md' ? size : undefined}
    if (ts.isJsxAttribute(n) && /^data-/.test(n.name.getText()) && n.initializer && ts.isJsxExpression(n.initializer)) {
      const e = n.initializer.expression;
      if (e && mentions(e, name)) hooks.push({kind: 'attr', name: n.name.getText()});
    }
    // root.setAttribute('data-accent', look.accent): the attribute is named after the prop.
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === 'setAttribute' &&
      n.arguments[0] &&
      ts.isStringLiteral(n.arguments[0]) &&
      n.arguments[0].text === `data-${name}`
    )
      hooks.push({kind: 'attr', name: n.arguments[0].text});
    // variant === 'block' && 'skeleton-block', horizontal && 'sortable-list-horizontal'
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
      ts.isStringLiteral(n.right)
    ) {
      const value = tested(n.left);
      if (value) hooks.push({kind: 'explicit', value, classes: n.right.text.split(/\s+/).filter(Boolean)});
    }
    ts.forEachChild(n, visit);
  };
  for (const sf of sources) visit(sf);
  return hooks;
}

/** The selectors value `v` needs, one list per hook; the value passes if one list is fully present. */
function expected(hooks: Hook[], v: string) {
  const out: {text: string; re: RegExp[]}[] = [];
  for (const h of hooks) {
    if (h.kind === 'class') out.push({text: `.${h.prefix}${v}`, re: [new RegExp(`\\.${esc(h.prefix + v)}(?![\\w-])`)]});
    if (h.kind === 'attr')
      out.push({text: `[${h.name}="${v}"]`, re: [new RegExp(`\\[${esc(h.name)}=["']?${esc(v)}["']?\\]`)]});
    if (h.kind === 'explicit' && h.value === v)
      out.push({
        text: h.classes.map((c) => `.${c}`).join(' and '),
        re: h.classes.map((c) => new RegExp(`\\.${esc(c)}(?![\\w-])`)),
      });
  }
  return out;
}

/** Runs the check. `readCss(file)` returns a stylesheet's text; tests pass one that drops a rule. */
export function checkVariants(
  readCss: (file: string) => string = (f) => readFileSync(join(cssRoot, 'components', f), 'utf8'),
): Result {
  const comps = units().filter((u) => u.kind === 'components');
  const filesOf = new Map(
    comps.map((u) => [
      u.name,
      readdirSync(u.dir)
        .filter((f) => /\.tsx?$/.test(f) && !/\.(test|demo)\.tsx?$/.test(f) && f !== 'index.ts')
        .map((f) => join(u.dir, f)),
    ]),
  );
  const program = createProgram([...filesOf.values()].flat());
  const checker = program.getTypeChecker();
  const result: Result = {misses: [], checked: 0, values: 0, behaviour: []};

  for (const u of comps) {
    const sources = filesOf.get(u.name)!.map((f) => program.getSourceFile(f)!);
    const cssFiles = [...readMeta(u).css, ...(EXTRA_CSS[u.name] ?? [])];
    const css = cssFiles.map((f) => readCss(f).replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
    const seen = new Set<string>();
    for (const sf of sources) {
      const defaults = destructuringDefaults(sf);
      for (const node of sf.statements) {
        if (!(ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) || !/Props$/.test(node.name.text))
          continue;
        for (const s of checker.getPropertiesOfType(checker.getTypeAtLocation(node.name))) {
          const decl = s.declarations?.[0];
          // Props this folder declares, and props it inherits from src/utils (which has no CSS of its own). An
          // inherited component prop (IconButton's `variant`) is checked in the folder that declares it.
          const declFile = decl?.getSourceFile();
          const fromUtils = !!declFile && declFile.fileName.startsWith(utilsDir);
          if (!decl || !declFile || seen.has(s.name)) continue;
          if (!fromUtils && !filesOf.get(u.name)!.includes(declFile.fileName)) continue;
          const t = checker.getTypeOfSymbolAtLocation(s, decl);
          const parts = (t.isUnion() ? t.types : [t]).filter(
            (x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)),
          );
          // `boolean | 'top' | 'end'` (Box border): the boolean is not a value with its own selector.
          const strings = parts.filter((x) => !(x.flags & ts.TypeFlags.BooleanLiteral));
          if (parts.length < 2 || !strings.length || !strings.every((x) => x.isStringLiteral())) continue;
          seen.add(s.name);
          const values = strings.map((x) => (x as ts.StringLiteralType).value);
          const hooks = hooksFor(fromUtils ? [...sources, declFile] : sources, s.name);
          const def = defaults[s.name]?.replace(/^['"]|['"]$/g, '');
          judge({component: u.name, prop: s.name, values, hooks, def, css, cssFiles}, result);
        }
      }
    }
  }
  return result;
}

/** Decides one union prop: every value needs a selector, or the prop is behaviour. Adds to `result`. */
export function judge(
  p: {
    component: string;
    prop: string;
    values: string[];
    hooks: Hook[];
    def: string | undefined;
    css: string;
    cssFiles: string[];
  },
  result: Result,
) {
  const {component, prop, values, hooks, def, css, cssFiles} = p;
  if (!hooks.length) {
    if (STYLING_PROPS.has(prop))
      result.misses.push({
        component,
        prop,
        value: '*',
        css: cssFiles.join(', '),
        expected: 'a class or data-* hook in the source',
      });
    else result.behaviour.push(`${component}.${prop}`);
    return;
  }
  result.checked++;
  for (const v of values) {
    result.values++;
    const options = expected(hooks, v);
    if (options.some((o) => o.re.every((r) => r.test(css)))) continue;
    // A default may rely on the base class, unless the source names a class for it explicitly.
    if (v === def && !hooks.some((h) => h.kind === 'explicit' && h.value === v)) continue;
    result.misses.push({
      component,
      prop,
      value: v,
      css: cssFiles.join(', ') || '(none)',
      expected: options.map((o) => o.text).join(' or ') || 'no hook emits this value',
    });
  }
}

const key = (x: {component: string; prop: string; value: string}) => `${x.component}.${x.prop}="${x.value}"`;

/** One line per unlisted miss or behaviour prop, and per list entry that no longer applies. Empty means it passes. */
export function failures(
  r: Result,
  exceptions: Exception[] = EXCEPTIONS,
  behaviour: Record<string, string> = BEHAVIOUR,
) {
  const excepted = new Set(exceptions.map(key));
  return [
    ...r.behaviour
      .filter((b) => !(b in behaviour))
      .map(
        (b) =>
          `${b}: reaches no class or data attribute. Give it a hook the check reads, or add it to BEHAVIOUR with the reason.`,
      ),
    ...Object.keys(behaviour)
      .filter((b) => !r.behaviour.includes(b))
      .map((b) => `${b}: listed in BEHAVIOUR but no longer found there. Remove the entry.`),
    ...r.misses
      .filter((m) => !excepted.has(key(m)))
      .map((m) => `${key(m)}: no ${m.expected} in ${m.css}. Add the rule, or an entry in EXCEPTIONS with the reason.`),
    ...exceptions
      .filter((e) => !r.misses.some((m) => key(m) === key(e)))
      .map((e) => `${key(e)}: listed in EXCEPTIONS but no longer missing. Remove the entry.`),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // `--css <dir>` reads another copy of packages/css/src (the test uses it to prove the exit code).
  const at = process.argv.indexOf('--css');
  const root = at > 0 ? process.argv[at + 1]! : cssRoot;
  const r = checkVariants((f) => readFileSync(join(root, 'components', f), 'utf8'));
  const lines = failures(r);
  if (lines.length) {
    console.error(lines.map((l) => `  ${l}`).join('\n'));
    console.error(
      `check-variants: ${lines.length} problem(s) (${relative(repoRoot, fileURLToPath(import.meta.url))}).`,
    );
    process.exit(1);
  }
  console.log(
    `check-variants: ${r.values} values of ${r.checked} styling props have a selector (${EXCEPTIONS.length} listed exceptions); ` +
      `${r.behaviour.length} union props listed as behaviour.`,
  );
}
