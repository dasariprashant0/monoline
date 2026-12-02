// Proves the variant check (check-variants.ts) passes on the real stylesheets and fails when a selector, a behaviour
// entry or a hook goes missing. Run: npm run check:variants -w @monoline/react.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {repoRoot} from './lib.ts';
import {BEHAVIOUR, EXCEPTIONS, checkVariants, failures, judge, type Result} from './check-variants.ts';

const cssRoot = join(repoRoot, 'packages', 'css', 'src');
const read = (f: string) => readFileSync(join(cssRoot, 'components', f), 'utf8');
const real = checkVariants(read);
const empty = (): Result => ({misses: [], checked: 0, values: 0, behaviour: []});

test('every styling value has a selector, apart from the listed exceptions and behaviour props', () => {
  assert.deepEqual(failures(real), []);
});

test('a removed selector fails: modifier class, data attribute, boolean union, token stylesheet', () => {
  const r = checkVariants((f) =>
    read(f)
      .replaceAll('.btn-ghost', '.btn-gone')
      .replaceAll('[data-tone="warning"]', '[data-tone="gone"]')
      .replaceAll('[data-border="top"]', '[data-border="gone"]')
      .replaceAll('[data-accent="rose"]', '[data-accent="gone"]'),
  );
  const lines = failures(r);
  assert.equal(lines.length, 4, lines.join('\n'));
  for (const [i, re] of [
    /^alert\.tone="warning": no \[data-tone="warning"\] in alert\.css/,
    /^box\.border="top": no \[data-border="top"\]/,
    /^button\.variant="ghost": no \.btn-ghost in 02-buttons\.css/,
    /^theme-provider\.accent="rose": no \[data-accent="rose"\] in .*accents\.css/,
  ].entries())
    assert.match(lines[i]!, re);
  // Listing a miss as an exception passes it; an exception that no longer misses fails.
  const ex = (component: string, prop: string, value: string) => ({
    component,
    prop,
    value,
    css: '',
    owner: '',
    reason: '',
  });
  const listed = [
    ...EXCEPTIONS,
    ex('alert', 'tone', 'warning'),
    ex('box', 'border', 'top'),
    ex('button', 'variant', 'ghost'),
    ex('theme-provider', 'accent', 'rose'),
  ];
  assert.deepEqual(failures(r, listed), []);
  assert.match(failures(real, [...EXCEPTIONS, ex('button', 'variant', 'ghost')])[0]!, /no longer missing/);
});

test('a prop new to the behaviour list fails, and so does an entry that left it', () => {
  const moved = {...real, behaviour: [...real.behaviour, 'sortable-list.orientation']};
  assert.match(failures(moved)[0]!, /^sortable-list\.orientation: reaches no class or data attribute/);
  assert.match(failures(real, EXCEPTIONS, {...BEHAVIOUR, 'gone.prop': 'x'})[0]!, /^gone\.prop: listed in BEHAVIOUR/);
});

test('variant, size or tone with no hook in the source is a miss; another prop becomes behaviour', () => {
  const base = {component: 'x', values: ['a', 'b'], hooks: [], def: 'a', css: '', cssFiles: ['x.css']};
  const r = empty();
  judge({...base, prop: 'variant'}, r);
  judge({...base, prop: 'orientation'}, r);
  assert.deepEqual(
    r.misses.map((m) => [m.prop, m.value, m.expected]),
    [['variant', '*', 'a class or data-* hook in the source']],
  );
  assert.deepEqual(r.behaviour, ['x.orientation']);
});

test('the CLI exits 1 and names the value when a stylesheet loses a selector', () => {
  const dir = mkdtempSync(join(tmpdir(), 'variants-'));
  try {
    cpSync(cssRoot, dir, {recursive: true});
    const file = join(dir, 'components', '02-buttons.css');
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('.btn-ghost', '.btn-gone'));
    const cli = fileURLToPath(new URL('./check-variants.ts', import.meta.url));
    const run = spawnSync(process.execPath, [cli, '--css', dir], {encoding: 'utf8'});
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stderr, /button\.variant="ghost"/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
