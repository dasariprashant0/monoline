// Roving focus (ADR 0017): toolbar, toggle, and the Tab stop of tabs and toggle-group. Tabs, toggle-group and
// segmented-control arrow keys are in controls.test.ts; their rtl runs in rtl.test.ts.
import {test, eq} from '../test.ts';

const outside = (role: string) => `!document.activeElement.closest('[role=${role}]')`;

test('roving: toolbar is one Tab stop; arrows wrap, Home and End jump; Shift+Tab comes back to the last control', async (p) => {
  await p.open('components/toolbar');
  const ex = await p.example('Text formatting');
  eq(await ex.count('.cdoc-stage [role=toolbar] [tabindex="0"]'), 1, 'one Tab stop in the toolbar');
  await ex.focus('[role=toolbar] button|Bold');
  await p.key('ArrowRight');
  await p.expectActive('button|Italic', 'ArrowRight');
  await p.key('End');
  await p.expectActive('button|Link', 'End');
  await p.key('ArrowRight');
  await p.expectActive('button|Bold', 'ArrowRight wraps to the first control');
  await p.key('ArrowLeft');
  await p.expectActive('button|Link', 'ArrowLeft wraps to the last control');
  await p.key('Home');
  await p.expectActive('button|Bold', 'Home');
  await p.key('ArrowDown');
  await p.expectActive('button|Bold', 'ArrowDown does nothing in a horizontal toolbar');
  await p.key('ArrowRight');
  await p.tab();
  await p.waitFor(outside('toolbar'), 'Tab should leave the toolbar in one step');
  await p.tab(1, true);
  await p.expectActive('button|Italic', 'Shift+Tab returns to the control focused last');
});

test('roving: toggle flips aria-pressed with Space and Enter; a disabled toggle is skipped by Tab', async (p) => {
  await p.open('components/toggle');
  const ex = await p.example('Basic');
  await ex.focus('button|Bold');
  eq(await p.activeAttr('aria-pressed'), 'false', 'Bold starts off');
  await p.key(' ');
  await p.waitFor(`document.activeElement.getAttribute('aria-pressed') === 'true'`, 'Space did not press Bold');
  eq(await p.activeAttr('data-state'), 'on', 'data-state follows');
  await p.key('Enter');
  await p.waitFor(`document.activeElement.getAttribute('aria-pressed') === 'false'`, 'Enter did not release Bold');
  await p.tab();
  await p.expectActive('button|Italic', 'Tab to Italic');
  await p.tab();
  await p.waitFor(
    `!document.activeElement.matches('button') || document.activeElement.textContent.trim() !== 'Locked'`,
    'a disabled toggle should not take focus',
  );
});

test('roving: Tab enters tabs and toggle-group on the selected item, the only Tab stop', async (p) => {
  await p.open('components/tabs');
  const tabs = await p.example('Horizontal');
  eq(await tabs.count('.cdoc-stage [role=tab][tabindex="0"]'), 1, 'one tabbable tab');
  eq(
    await tabs.attr('.cdoc-stage [role=tab][tabindex="0"]', 'aria-selected'),
    'true',
    'the tabbable tab is the selected one',
  );
  await tabs.focus('[role=tab]|Overview');
  await p.key('ArrowRight');
  await p.expectActive('[role=tab]|Activity', 'ArrowRight');
  eq(await tabs.count('.cdoc-stage [role=tab][tabindex="0"]'), 1, 'still one tabbable tab after moving');
  await p.open('components/toggle-group');
  const g = await p.example('Single');
  eq(await g.count('.cdoc-stage [role=radio][tabindex="0"]'), 1, 'one tabbable item');
  eq(
    await g.attr('.cdoc-stage [role=radio][tabindex="0"]', 'aria-checked'),
    'true',
    'the tabbable item is the pressed one',
  );
  await g.focus('[role=radio]|30 days');
  await p.key('ArrowRight');
  await p.tab();
  await p.waitFor(outside('radiogroup'), 'Tab should leave the toggle group');
  await p.tab(1, true);
  await p.expectActive('[role=radio]|30 days', 'Shift+Tab comes back to the pressed item, not the last focused');
});
