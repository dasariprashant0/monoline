// Card and Table: no interactive parts of their own, so Tab must reach their interactive children in order with no trap,
// and an overflowing table must be scrollable from the keyboard (a named, focusable region; WCAG 2.1.1).
import {test, assert, eq} from '../test.ts';
import type {Scope} from '../page.ts';

// The docs site adds a "#" heading link (.h-anchor) to every h3 in a live example, CardTitle included: apps/docs/src/shell/headings.ts
// skips `.stage`, but examples render in `.cdoc-stage`. That is a docs bug, not Card's, so these tests step over those links.
// ponytail: drop DOCS_ANCHOR once headings.ts skips `.cdoc-stage`.
const DOCS_ANCHOR = '.h-anchor';
const tab = async (p: Scope, back = false) => {
  await p.tab(1, back);
  while (await p.eval(`document.activeElement.matches(${JSON.stringify(DOCS_ANCHOR)})`)) await p.tab(1, back);
};

test('card: Tab reaches the footer buttons in order and leaves the card; Shift+Tab comes back', async (p) => {
  await p.open('components/card');
  const ex = await p.example('Basic');
  const inCard = `!!document.activeElement.closest('.card')`;
  await ex.focus('button|Open');
  await tab(p, true);
  assert(
    !(await p.eval(inCard)),
    `Shift+Tab from the first button should leave the card; it is on ${await p.active()}`,
  );
  await tab(p);
  await p.expectActive('.card button|Open', 'Tab into the card');
  await tab(p);
  await p.expectActive('.card button|Share', 'second Tab');
  await tab(p);
  assert(!(await p.eval(inCard)), `Tab from the last button should leave the card; it is on ${await p.active()}`);
  await tab(p, true);
  await p.expectActive('.card button|Share', 'Shift+Tab back into the card');
});

test('card: an interactive card is one named link, one tab stop', async (p) => {
  await p.open('components/card');
  const ex = await p.example('Interactive link');
  const stops = await p.eval(
    `[...document.querySelector('[data-e2e="e2e-interactive-link"] .card').parentElement.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])')].filter((e) => !e.matches(${JSON.stringify(DOCS_ANCHOR)})).map((e) => e.tagName + ' ' + e.innerText.replace(/#/g, '').replace(/\\s+/g, ' ').trim())`,
  );
  eq(stops, ['A Read the guide 5 minutes'], 'tab stops inside the card wrapper');
  await ex.focus('a.card');
  await p.expectActive('a.card', 'the link itself takes focus');
  assert(
    await p.eval(`getComputedStyle(document.activeElement).outlineStyle !== 'none'`),
    'focused card shows no focus outline',
  );
});

test('table: a wide table scrolls with the arrow keys from its named, focusable region, and Tab leaves it', async (p) => {
  await p.open('components/table', {width: 360, height: 800, mobile: true});
  const ex = await p.example('Basic');
  const region = '[role=region]';
  await ex.expectAttr(region, 'aria-label', 'Team', 'region name');
  await ex.expectAttr(region, 'tabindex', '0', 'region is a tab stop');
  // Make sure it overflows at this width, as a real wide table would.
  await p.eval(
    `(() => { const w = document.querySelector('[data-e2e="e2e-basic"] [role=region]'); if (w.scrollWidth <= w.clientWidth) w.querySelector('table').style.minWidth = '900px'; })()`,
  );
  assert(
    await p.eval(
      `(() => { const w = document.querySelector('[data-e2e="e2e-basic"] [role=region]'); return w.scrollWidth > w.clientWidth; })()`,
    ),
    'table does not overflow its region',
  );
  await ex.focus(region);
  for (let i = 0; i < 5; i++) await p.key('ArrowRight');
  await p.settle();
  const left = await p.eval(`document.querySelector('[data-e2e="e2e-basic"] [role=region]').scrollLeft`);
  assert((left as number) > 0, `ArrowRight did not scroll the table region (scrollLeft ${left})`);
  await p.key('ArrowLeft');
  await p.key('Home');
  await p.tab();
  assert(
    !(await p.eval(`document.activeElement.matches('[role=region]')`)),
    `Tab did not leave the table region; focus is on ${await p.active()}`,
  );
  await p.tab(1, true);
  await p.expectActive('[data-e2e="e2e-basic"] [role=region]', 'Shift+Tab back to the region');
});
