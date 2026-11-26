// Proves the variant check (check-variants.ts) passes on the real stylesheets and fails when one selector is gone.
// Run: npm run check:variants -w @monoline/react.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {repoRoot} from './lib.ts';
import {checkVariants, failures} from './check-variants.ts';

const read = (f: string) => readFileSync(join(repoRoot, 'packages', 'css', 'src', 'components', f), 'utf8');

test('every styling value has a selector, apart from the listed exceptions', () => {
  assert.deepEqual(failures(checkVariants(read)), []);
});

test('removing .btn-ghost and [data-tone="warning"] fails the check with both values named', () => {
  const r = checkVariants((f) =>
    read(f).replaceAll('.btn-ghost', '.btn-gone').replaceAll('[data-tone="warning"]', '[data-tone="gone"]'),
  );
  const lines = failures(r);
  assert.equal(lines.length, 2);
  assert.match(lines[0]!, /^alert\.tone="warning": no \[data-tone="warning"\] in alert\.css/);
  assert.match(lines[1]!, /^button\.variant="ghost": no \.btn-ghost in 02-buttons\.css/);
  // Listing a miss as an exception passes it; an exception that no longer misses fails.
  const ghost = {
    component: 'button',
    prop: 'variant',
    value: 'ghost',
    css: '02-buttons.css',
    owner: 'test',
    reason: 'test',
  };
  const warning = {...ghost, component: 'alert', prop: 'tone', value: 'warning', css: 'alert.css'};
  assert.deepEqual(failures(r, [ghost, warning]), []);
  assert.match(failures(checkVariants(read), [ghost])[0]!, /no longer missing/);
});
