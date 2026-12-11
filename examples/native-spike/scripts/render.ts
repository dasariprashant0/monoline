// The web render check: loads dist/ (run `npm run build` first) in headless Chrome and checks that Button, Input and
// Switch render through react-native-web with the token colours, switch the theme, and log no console errors.
// Chrome is blocked by the agent sandbox: run it outside. Exits 1 on any failed row. Screenshots go to dist/shots/.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {launchChrome, serveDist} from '../../../scripts/lib/cdp.ts';

type Colors = Record<string, string>;
const native = JSON.parse(readFileSync(new URL('../../../packages/tokens/dist/native.json', import.meta.url), 'utf8'));
const warm: Colors = native.colors.warm.orange;
const dark: Colors = native.colors.dark.orange;
// Chrome reports colours as rgb()/rgba(); the tokens are hex or rgba().
const rgb = (hex: string) => {
  if (!hex.startsWith('#')) return hex;
  const n = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${n.join(', ')})`;
};

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const {server, base} = await serveDist(dist);
const {cdp, evaluate, listeners, close} = await launchChrome({label: 'native-spike'});
const errors: string[] = [];
listeners.push((msg) => {
  if (msg.method === 'Runtime.exceptionThrown')
    errors.push(msg.params.exceptionDetails.exception?.description ?? 'exception');
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(msg.params.type))
    errors.push(
      msg.params.args.map((a: {value?: unknown; description?: string}) => a.value ?? a.description).join(' '),
    );
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
});
await cdp('Runtime.enable');
await cdp('Log.enable');
await cdp('Emulation.setDeviceMetricsOverride', {width: 1024, height: 900, deviceScaleFactor: 1, mobile: false});
await cdp('Page.navigate', {url: base});
for (let i = 0; i < 100 && !(await evaluate(`!!document.querySelector('[data-testid="switch"]')`)); i++)
  await new Promise((r) => setTimeout(r, 50));

const rows: [string, boolean, string][] = [];
const check = (name: string, ok: boolean, detail: string) => rows.push([name, ok, detail]);
const style = (id: string, prop: string) =>
  evaluate(`getComputedStyle(document.querySelector('[data-testid="${id}"]')).${prop}`);
const attr = (id: string, name: string) =>
  evaluate(`document.querySelector('[data-testid="${id}"]')?.getAttribute('${name}') ?? null`);
const text = (id: string, prop: string) =>
  evaluate(
    `(() => { const el = [...document.querySelector('[data-testid="${id}"]').querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim()); return getComputedStyle(el).${prop}; })()`,
  );
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function shot(name: string) {
  const {data} = await cdp('Page.captureScreenshot', {format: 'png'});
  writeFileSync(`${dist}shots/${name}.png`, Buffer.from(data, 'base64'));
}
mkdirSync(`${dist}shots`, {recursive: true});

async function colours(theme: string, c: Colors) {
  const eq = (name: string, got: string, want: string) =>
    check(`${theme}: ${name}`, got === rgb(want), `${got} (token ${want})`);
  eq('page background', await style('page', 'backgroundColor'), c.background!);
  eq('solid button background', await style('btn-solid', 'backgroundColor'), c.foreground!);
  eq('solid button text', await text('btn-solid', 'color'), c.background!);
  eq('line button border', await style('btn-line', 'borderTopColor'), c.foreground!);
  eq('danger button text', await text('btn-danger', 'color'), c.danger!);
  eq('input border', await style('input', 'borderTopColor'), c.foreground!);
  eq('invalid input border', await style('input-invalid', 'borderTopColor'), c.danger!);
  eq('input text', await style('input-invalid', 'color'), c.foreground!);
}

// Structure and accessibility: what react-native-web turns the RN props into.
const buttons = await evaluate(`[...document.querySelectorAll('[role="button"]')].map((b) => b.textContent)`);
check('buttons render with role=button', buttons.length === 8, JSON.stringify(buttons));
check(
  'loading button is aria-busy',
  (await attr('btn-loading', 'aria-busy')) === 'true',
  String(await attr('btn-loading', 'aria-busy')),
);
check(
  'disabled button is aria-disabled',
  (await attr('btn-disabled', 'aria-disabled')) === 'true',
  String(await attr('btn-disabled', 'aria-disabled')),
);
check(
  'sm and lg heights from control tokens',
  `${await style('btn-sm', 'height')} ${await style('btn-lg', 'height')}` ===
    `${native.values['control-sm']}px ${native.values['control-lg']}px`,
  `${await style('btn-sm', 'height')} ${await style('btn-lg', 'height')}`,
);
const input = await evaluate(
  `(() => { const i = document.querySelector('[data-testid="input"]'); return i.tagName + ' ' + i.getAttribute('aria-label'); })()`,
);
check('input is a named <input>', input === 'INPUT Email', input);
check(
  'disabled input is read-only',
  (await evaluate(`document.querySelector('[data-testid="input-disabled"]').readOnly`)) === true,
  'readOnly',
);
check(
  'invalid input is aria-invalid, valid one is not',
  `${await attr('input-invalid', 'aria-invalid')} ${await attr('input', 'aria-invalid')}` === 'true null',
  `${await attr('input-invalid', 'aria-invalid')} ${await attr('input', 'aria-invalid')}`,
);
// hitSlop: records what the web does with it. react-native-web's Pressable and View never read hitSlop, so a point
// 10px above the switch (inside the 14px slop) should hit something else. A device would differ: unverified.
const slop = await evaluate(
  `(() => { const s = document.querySelector('[data-testid="switch"]'); const r = s.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top - 10); return [Math.round(r.width) + 'x' + Math.round(r.height), s.contains(hit)].join(' '); })()`,
);
check('web ignores hitSlop: 10px above the switch misses it', slop.endsWith(' false'), `box ${slop}`);
check(
  'switch has role=switch, aria-checked=false',
  `${await attr('switch', 'role')} ${await attr('switch', 'aria-checked')}` === 'switch false',
  `${await attr('switch', 'role')} ${await attr('switch', 'aria-checked')}`,
);
check(
  'switch is named by its label',
  (await attr('switch', 'aria-label')) === 'Autosave',
  String(await attr('switch', 'aria-label')),
);
check(
  'defaultChecked switch is checked',
  (await attr('switch-on', 'aria-checked')) === 'true',
  String(await attr('switch-on', 'aria-checked')),
);

// axe has no React Native port; on the web render it checks what react-native-web makes of the RN props. axe-core
// comes from the repo root's install (the react package's tests use it), so it adds no dependency here.
async function axe(theme: string) {
  const r = await evaluate(
    `axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}).then((r) => r.violations.map((v) => v.id + ' (' + v.nodes.length + ')'))`,
  );
  check(`${theme}: axe WCAG 2.2 AA`, r.length === 0, r.join(', ') || 'no violations');
}
await evaluate(readFileSync(new URL('../../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8'));

await colours('warm', warm);
await axe('warm');
await shot('warm');

// Interaction: a click toggles the switch; Tab reaches the first button and draws the accent ring.
await evaluate(`document.querySelector('[data-testid="switch"]').click()`);
await sleep(50);
check(
  'click toggles the switch',
  (await attr('switch', 'aria-checked')) === 'true',
  String(await attr('switch', 'aria-checked')),
);
await cdp('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9});
await cdp('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9});
await sleep(50);
const ring = await evaluate(
  `(() => { const a = document.activeElement; const s = getComputedStyle(a); return [a.dataset.testid, s.outlineWidth, s.outlineStyle, s.outlineColor, s.outlineOffset].join(' '); })()`,
);
check(
  'Tab focuses the solid button with a 2px accent ring',
  ring === `btn-solid 2px solid ${rgb(warm.accent!)} 3px`,
  ring,
);

// Theme switch through the provider: the "Dark theme" switch sets ThemeProvider theme="dark".
await evaluate(`document.querySelector('[data-testid="theme"]').click()`);
await sleep(300);
await colours('dark', dark);
await axe('dark');
await shot('dark');

check('no console errors or warnings', errors.length === 0, errors.join(' | ') || 'none');
close();
server.close();
const width = Math.max(...rows.map(([n]) => n.length));
for (const [name, ok, detail] of rows) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(width)}  ${detail}`);
const failed = rows.filter(([, ok]) => !ok).length;
console.log(`\n${rows.length - failed} of ${rows.length} passed. Screenshots: dist/shots/warm.png, dark.png`);
process.exit(failed ? 1 : 0);
