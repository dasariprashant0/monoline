// Keyboard e2e for the M3 form validation set: button, input, textarea. Select's keyboard tests are in pickers.test.ts.
import {test, assert, eq} from '../test.ts';
import type {Scope} from '../page.ts';

// Name and description as the Field wires them: the control's <label>, and the text of every aria-describedby id.
const wiring = (ex: Scope, spec: string) =>
  ex.prop(
    spec,
    `(e) => ({
      name: [...e.labels].map((l) => l.textContent.trim()).join(' '),
      description: (e.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map((id) => document.getElementById(id)?.textContent.trim()).join(' | '),
      invalid: e.getAttribute('aria-invalid'),
    })`,
  ) as Promise<unknown>;

test('button: Enter and Space activate; Tab skips disabled; loading stays focusable and blocks activation', async (p) => {
  await p.open('components/button');
  const ex = await p.example('States'); // Small, Disabled, Saving (loading)
  // Runs after React's handlers, so defaultPrevented shows whether the component blocked the click.
  await p.eval(
    `window.__hits = []; addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) __hits.push(b.textContent.trim() + ':' + e.defaultPrevented); })`,
  );
  await ex.focus('button|Small');
  await p.key('Enter');
  await p.key(' ');
  await p.key('Tab');
  assert((await p.active()).includes('Saving'), `Tab should skip Disabled and land on Saving, got ${await p.active()}`);
  eq(await p.activeAttr('aria-busy'), 'true', 'loading button is aria-busy');
  await p.key('Enter');
  await p.key(' ');
  eq(
    await p.eval(`__hits.join(',')`),
    'Small:false,Small:false,Saving:true,Saving:true',
    'Enter and Space click Small; on Saving the click is blocked',
  );
});

for (const [name, spec, typed] of [
  ['input', 'input[type=email]', 'ada@lovelace'],
  ['textarea', 'textarea', 'Line one'],
] as const) {
  test(`${name}: Tab reaches it, typing works, the Field label, hint and error are wired`, async (p) => {
    await p.open(`components/${name}`);
    const ex = await p.example('In a field');
    await ex.focus(spec);
    await p.tab(1, true);
    await p.tab();
    assert(await ex.activeIs(spec), `Shift+Tab then Tab should come back to the ${name}, got ${await p.active()}`);
    await p.eval(`document.activeElement.select()`);
    await p.type(typed);
    eq(await ex.prop(spec, '(e) => e.value'), typed, 'typed text');
    const w = await wiring(ex, spec);
    const expected =
      name === 'input'
        ? {
            name: 'Email',
            description: 'We never share it. | Enter an email address, like ada@example.com.',
            invalid: 'true',
          }
        : {name: 'Notes', description: 'Markdown works. | Write at least one line before you save.', invalid: 'true'};
    eq(JSON.stringify(w), JSON.stringify(expected), 'label, hint, error and aria-invalid');
  });
}
test('textarea: Enter adds a new line', async (p) => {
  await p.open('components/textarea');
  const ex = await p.example('In a field');
  await ex.focus('textarea');
  await p.type('a');
  await p.key('Enter');
  await p.type('b');
  eq(await ex.prop('textarea', '(e) => e.value'), 'a\nb', 'two lines');
});

test('button, input, textarea, select: no sideways scroll at 360px', async (p) => {
  for (const name of ['button', 'input', 'textarea', 'select']) {
    await p.open(`components/${name}`, {width: 360});
    const over = await p.eval(
      `[...document.querySelectorAll('.cdoc-example')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.querySelector('h3')?.textContent).join(', ')`,
    );
    eq(over, '', `${name}: examples wider than their box at 360px`);
  }
});
