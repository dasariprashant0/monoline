// Variant check (run by `npm run check`, ADR 0020). For every component, each value of a string-literal union prop
// that the component turns into a CSS hook must have a selector in the stylesheets its meta.json `css` lists.
// The hook is read from the component's own source, so the check needs no naming convention:
//   className={cx('btn', `btn-${variant}`)}        -> value v needs `.btn-v`
//   data-tone={tone}  (or data-size={size !== 'md' ? size : undefined})  -> `[data-tone="v"]`
//   variant === 'block' && 'skeleton-block'          -> `.skeleton-block` for that one value
// A default value may have no rule of its own: the base class styles it. A union prop that reaches no class or data
// attribute is behaviour (`type`, `dir`, `orientation`...) and is listed in the summary, except `variant`, `size` and
// `tone`, which are always styling props: one with no hook in the source fails (a lookup table the check cannot read).
// Known misses and false positives live in EXCEPTIONS below; an exception that no longer matches also fails.
import ts from 'typescript';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readMeta, repoRoot, units} from './lib.ts';
import {createProgram, destructuringDefaults} from './props-extract.ts';

type Exception = {component: string; prop: string; value: string; css: string; owner: string; reason: string};

// Each entry is a real miss (CSS to add, owner named) or a false positive (reason given). Remove an entry once fixed.
export const EXCEPTIONS: Exception[] = [];

const STYLING_PROPS = new Set(['variant', 'size', 'tone']);
const cssDir = join(repoRoot, 'packages', 'css', 'src', 'components');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Hook =
  | {kind: 'class'; prefix: string}
  | {kind: 'attr'; name: string}
  | {kind: 'explicit'; value: string; classes: string[]};
export type Miss = {component: string; prop: string; value: string; css: string; expected: string};
export type Result = {misses: Miss[]; checked: number; values: number; behaviour: string[]};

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
  readCss: (file: string) => string = (f) => readFileSync(join(cssDir, f), 'utf8'),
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
    const cssFiles = readMeta(u).css;
    const css = cssFiles.map((f) => readCss(f).replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
    const seen = new Set<string>();
    for (const sf of sources) {
      const defaults = destructuringDefaults(sf);
      for (const node of sf.statements) {
        if (!(ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) || !/Props$/.test(node.name.text))
          continue;
        for (const s of checker.getPropertiesOfType(checker.getTypeAtLocation(node.name))) {
          const decl = s.declarations?.[0];
          // Only props this folder declares: an inherited `variant` is checked where it is declared.
          if (!decl || !filesOf.get(u.name)!.includes(decl.getSourceFile().fileName) || seen.has(s.name)) continue;
          const t = checker.getTypeOfSymbolAtLocation(s, decl);
          const parts = (t.isUnion() ? t.types : [t]).filter((x) => !(x.flags & ts.TypeFlags.Undefined));
          if (parts.length < 2 || !parts.every((x) => x.isStringLiteral())) continue;
          seen.add(s.name);
          const values = parts.map((x) => (x as ts.StringLiteralType).value);
          const hooks = hooksFor(sources, s.name);
          if (!hooks.length) {
            if (STYLING_PROPS.has(s.name))
              result.misses.push({
                component: u.name,
                prop: s.name,
                value: '*',
                css: cssFiles.join(', '),
                expected: 'a class or data-* hook in the source',
              });
            else result.behaviour.push(`${u.name}.${s.name}`);
            continue;
          }
          result.checked++;
          const def = defaults[s.name]?.replace(/^['"]|['"]$/g, '');
          for (const v of values) {
            result.values++;
            const options = expected(hooks, v);
            if (options.some((o) => o.re.every((r) => r.test(css)))) continue;
            // A default may rely on the base class, unless the source names a class for it explicitly.
            if (v === def && !hooks.some((h) => h.kind === 'explicit' && h.value === v)) continue;
            result.misses.push({
              component: u.name,
              prop: s.name,
              value: v,
              css: cssFiles.join(', ') || '(none)',
              expected: options.map((o) => o.text).join(' or ') || 'no hook emits this value',
            });
          }
        }
      }
    }
  }
  return result;
}

const key = (x: {component: string; prop: string; value: string}) => `${x.component}.${x.prop}="${x.value}"`;

/** One line per miss not in `exceptions` and per exception that no longer misses. Empty means the check passes. */
export function failures(r: Result, exceptions: Exception[] = EXCEPTIONS) {
  const excepted = new Set(exceptions.map(key));
  return [
    ...r.misses
      .filter((m) => !excepted.has(key(m)))
      .map((m) => `${key(m)}: no ${m.expected} in ${m.css}. Add the rule, or an entry in EXCEPTIONS with the reason.`),
    ...exceptions
      .filter((e) => !r.misses.some((m) => key(m) === key(e)))
      .map((e) => `${key(e)}: listed in EXCEPTIONS but no longer missing. Remove the entry.`),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = checkVariants();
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
      `${r.behaviour.length} union props reach no class or data attribute: ${r.behaviour.join(', ')}`,
  );
}
