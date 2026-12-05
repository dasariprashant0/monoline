// Components moved off Radix in ADR 0021, in real Chrome. Collapsible and Accordion: keyboard, Tab stops, aria wiring,
// closed panels kept for Find in page with hidden="until-found", and the --radix-*-content-height variables that
// height animations read. ScrollArea: what jsdom cannot lay out (bar visibility, thumb size and position, drag, wheel).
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

// ---- scroll-area ("Vertical" demo: 160px tall, 20 lines)
const sa = `document.querySelector('[data-e2e] .cdoc-stage .scroll-area')`;
const vp = `${sa}.querySelector('.scroll-viewport')`;
const geo = (p: {eval: (e: string) => Promise<unknown>}) =>
  p.eval(`(() => {
    const v = ${vp}, bar = ${sa}.querySelector('.scroll-bar'), t = bar?.querySelector('.scroll-thumb');
    const m = t && new DOMMatrix(getComputedStyle(t).transform);
    return {top: v.scrollTop, max: v.scrollHeight - v.clientHeight, bar: bar?.dataset.state ?? null,
      track: bar ? bar.clientHeight - parseFloat(getComputedStyle(bar).paddingTop) - parseFloat(getComputedStyle(bar).paddingBottom) : 0,
      thumb: t ? t.getBoundingClientRect().height : 0, y: m ? m.m42 : 0, ratio: v.clientHeight / v.scrollHeight};
  })()`) as Promise<{
    top: number;
    max: number;
    bar: string | null;
    track: number;
    thumb: number;
    y: number;
    ratio: number;
  }>;

test('scroll-area: the bar shows on hover, its thumb is sized to the visible part, and it hides after the pointer leaves', async (p) => {
  await p.open('components/scroll-area');
  await p.example('Vertical');
  eq((await geo(p)).bar, null, 'no bar before hover (type hover)');
  await p.hover('.cdoc-stage .scroll-area');
  await p.waitFor(
    `${sa}.querySelector('.scroll-bar[data-state=visible] .scroll-thumb')`,
    'hover did not show the bar and thumb',
  );
  const g = await geo(p);
  assert(
    Math.abs(g.thumb - Math.max(18, g.ratio * g.track)) < 1.5,
    `thumb ${g.thumb}px, expected ${g.ratio} of ${g.track}px`,
  );
  await p.mouse('mouseMoved', 1, 1);
  await p.waitFor(`!${sa}.querySelector('.scroll-bar')`, 'bar did not hide after the pointer left', 2000);
});

test('scroll-area: the thumb follows scrolling; dragging it, clicking the track and the wheel over the bar scroll the viewport', async (p) => {
  await p.open('components/scroll-area');
  await p.example('Vertical');
  await p.hover('.cdoc-stage .scroll-area');
  await p.waitFor(`${sa}.querySelector('.scroll-thumb')`, 'no thumb on hover');
  await p.eval(`${vp}.scrollTop = (${vp}.scrollHeight - ${vp}.clientHeight) / 2`);
  await p.settle();
  let g = await geo(p);
  assert(
    Math.abs(g.y - (g.track - g.thumb) / 2) < 2,
    `thumb at ${g.y}px for half scroll, expected ${(g.track - g.thumb) / 2}`,
  );
  // drag the thumb down by a quarter of the free track
  const t = await p.rect('.cdoc-stage .scroll-thumb');
  const step = (g.track - g.thumb) / 4;
  await p.drag(t!.x + t!.w / 2, t!.y + t!.h / 2, [
    [t!.x + t!.w / 2, t!.y + t!.h / 2 + step / 2],
    [t!.x + t!.w / 2, t!.y + t!.h / 2 + step],
  ]);
  g = await geo(p);
  assert(Math.abs(g.top - g.max * 0.75) < g.max * 0.05, `drag scrolled to ${g.top}, expected about ${g.max * 0.75}`);
  // click the track near its top: the thumb centre jumps there, so the viewport scrolls back to the start
  const bar = await p.rect('.cdoc-stage .scroll-bar');
  await p.clickAt(bar!.x + bar!.w / 2, bar!.y + 3);
  g = await geo(p);
  eq(g.top, 0, 'track click near the top scrolls to the start');
  await p.scrollTo('.cdoc-stage .scroll-bar');
  const page = await p.eval('scrollY');
  await p.wheel('.cdoc-stage .scroll-bar', 60);
  g = await geo(p);
  assert(g.top > 0, 'the wheel over the bar did not scroll the viewport');
  eq(await p.eval('scrollY'), page, 'the wheel over the bar must not scroll the page');
});

test('scroll-area: the viewport is focusable and scrolls by keyboard', async (p) => {
  await p.open('components/scroll-area');
  const ex = await p.example('Vertical');
  await ex.focus('[aria-label="Release notes"]');
  await p.key('End');
  await p.waitFor(`${vp}.scrollTop > 0`, 'End did not scroll the focused viewport');
});
