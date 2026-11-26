// Collapsible and Accordion in real Chrome (ADR 0021): keyboard, Tab stops, aria wiring, closed panels kept for
// Find in page with hidden="until-found", and the --radix-*-content-height variables that height animations read.
import {test, assert, eq} from '../test.ts';

// Closed panels are not "visible" to the page helpers (until-found gives them no height), so read them directly.
const hiddenOf = (p: {eval: (e: string) => Promise<unknown>}, sel: string) =>
  p.eval(`document.querySelector('[data-e2e] ${sel}')?.getAttribute('hidden')`);
const heightVar = (sel: string, name: string) =>
  `parseFloat(getComputedStyle(document.querySelector('[data-e2e] ${sel}')).getPropertyValue('${name}')) > 0`;

test('collapsible: Enter and Space toggle; aria-controls names the shown content; closed content is hidden until found', async (p) => {
  await p.open('components/collapsible');
  const ex = await p.example('Show more');
  const t = 'button|Show details';
  eq(await p.attr(t, 'aria-expanded'), 'false', 'starts closed');
  eq(await p.attr(t, 'aria-controls'), null, 'no aria-controls while closed');
  eq(await hiddenOf(p, '.cdoc-stage .collapsible-content'), 'until-found', 'closed content stays for Find in page');
  await ex.focus(t);
  await p.key('Enter');
  await p.waitFor(`__e2e.find('${t}').getAttribute('aria-expanded') === 'true'`, 'Enter did not open it');
  const id = await p.attr(t, 'aria-controls');
  assert(id, 'aria-controls missing while open');
  eq(
    await p.eval(
      `(() => { const c = document.getElementById(${JSON.stringify(id)}); return [c.className, c.hidden, __e2e.visible(c)]; })()`,
    ),
    ['collapsible-content', false, true],
    'aria-controls points at the shown content',
  );
  await p.waitFor(
    heightVar('.cdoc-stage .collapsible-content', '--radix-collapsible-content-height'),
    'no height variable',
  );
  await p.key(' ');
  await p.waitFor(`__e2e.find('${t}').getAttribute('aria-expanded') === 'false'`, 'Space did not close it');
  eq(await hiddenOf(p, '.cdoc-stage .collapsible-content'), 'until-found', 'closed again: hidden until found');
});

test('collapsible: finding closed text (beforematch) opens it', async (p) => {
  await p.open('components/collapsible');
  await p.example('Show more');
  eq(await hiddenOf(p, '.cdoc-stage .collapsible-content'), 'until-found', 'closed content is mounted');
  await p.eval(
    `document.querySelector('[data-e2e] .cdoc-stage .collapsible-content').dispatchEvent(new Event('beforematch'))`,
  );
  await p.waitFor(
    `__e2e.find('button|Show details').getAttribute('aria-expanded') === 'true'`,
    'beforematch did not open the collapsible',
  );
});

test('accordion: every trigger is a Tab stop; closed panels are hidden until found; open panels carry the height variable', async (p) => {
  await p.open('components/accordion');
  const one = 'button|What is Monoline?',
    two = 'button|Do I need React?';
  await p.example('Single, collapsible');
  // The docs page puts an anchor link after each h3, so check the Tab order directly rather than pressing Tab.
  eq(
    await p.eval(`[...document.querySelectorAll('[data-e2e] .cdoc-stage .acc-trigger')].map((t) => t.tabIndex)`),
    [0, 0],
    'every trigger is a Tab stop',
  );
  await p.waitFor(
    heightVar('.cdoc-stage [role=region]', '--radix-accordion-content-height'),
    'open panel has no height',
  );
  eq(
    await p.eval(
      `[...document.querySelectorAll('[data-e2e] .cdoc-stage .acc-content')].map((c) => [c.dataset.state, c.getAttribute('hidden')])`,
    ),
    [
      ['open', null],
      ['closed', 'until-found'],
    ],
    'closed panel kept with hidden=until-found',
  );
  eq(await p.attr(two, 'aria-controls'), null, 'closed trigger has no aria-controls');
  await p.eval(
    `document.querySelectorAll('[data-e2e] .cdoc-stage .acc-content')[1].dispatchEvent(new Event('beforematch'))`,
  );
  await p.waitFor(`__e2e.find('${two}').getAttribute('aria-expanded') === 'true'`, 'beforematch did not open the item');
  eq(await p.attr(one, 'aria-expanded'), 'false', 'single mode closed the first item');
});
