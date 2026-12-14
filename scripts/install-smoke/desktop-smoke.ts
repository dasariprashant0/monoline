// Self-check for `node scripts/install-smoke/desktop.ts`, which copies this file over `src/smoke.ts` (an empty stub)
// in the Electron and Tauri starters, so a normal build of a starter ships none of it. It runs inside the shell's own
// web view (Chromium in Electron, WKWebView in Tauri on macOS) against the representative set (demo.tsx) and hands its
// result to the shell: Electron's main process reads `window.__monolineSmoke`, Tauri gets the `report` command.

type Check = {name: string; ok: boolean; detail: string};
type Result = {ok: boolean; checks: Check[]; errors: string[]; userAgent: string};

declare global {
  interface Window {
    __monolineSmoke?: Promise<Result>;
    __TAURI_INTERNALS__?: {invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>};
  }
}

const html = document.documentElement;
// This module is imported before React, so this is <html> as the inline themeScript left it.
const before = {accent: html.dataset.accent, rendered: (document.getElementById('root')?.childElementCount ?? 0) > 0};
const errors: string[] = [];
addEventListener('error', (e) => errors.push(`error: ${e.message}`));
addEventListener('unhandledrejection', (e) => errors.push(`unhandled rejection: ${String(e.reason)}`));
document.addEventListener('securitypolicyviolation', (e) => errors.push(`csp: ${e.violatedDirective} ${e.blockedURI}`));
const consoleError = console.error;
console.error = (...args: unknown[]) => {
  errors.push(args.map(String).join(' '));
  consoleError(...args);
};

const q = (selector: string) => document.querySelector<HTMLElement>(selector);
const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === text);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
// Timers, not requestAnimationFrame: a hidden window may never paint a frame.
const until = async (found: () => unknown, ms = 3000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (found()) return true;
  return false;
};

const run = async (): Promise<Check[]> => {
  const checks: Check[] = [];
  const check = (name: string, ok: boolean, detail = '') => checks.push({name, ok, detail});
  check(
    '<html> has data-accent="teal" before React renders',
    before.accent === 'teal' && !before.rendered,
    JSON.stringify(before),
  );
  check('the app rendered', await until(() => q('.btn')));
  await wait(300); // ThemeProvider writes <html> in an effect after its first render
  check(
    '<html> still has data-accent="teal" after hydration',
    html.dataset.accent === 'teal',
    `${html.dataset.accent}`,
  );
  const accent = getComputedStyle(html).getPropertyValue('--accent').trim().toLowerCase();
  check(
    'the computed --accent is teal (the stylesheet loaded and applied)',
    ['#0f766e', '#2dd4bf', '#5eead4'].includes(accent),
    accent,
  );
  const roots: [string, string][] = [
    ['Button', '.btn'],
    ['Field', '.field'],
    ['Input', 'input.input'],
    ['Switch', '.sw'],
    ['Checkbox', '.checkbox'],
    ['Select', '.select-trigger[role="combobox"]'],
    ['Tabs', '.tabs-root [role="tablist"]'],
    ['Dialog trigger', '[aria-haspopup="dialog"]'],
    ['DropdownMenu trigger', '[aria-haspopup="menu"]'],
    ['Slider', '.slider [role="slider"]'],
    ['Toast viewport', '.toast-viewport'],
  ];
  for (const [name, selector] of roots) check(`${name} is in the DOM`, Boolean(q(selector)), selector);

  button('Open dialog')?.click();
  check('clicking the Dialog trigger opens a <dialog open>', await until(() => q('dialog[open]')));
  button('Close')?.click();
  check('its Close button closes it', await until(() => !q('dialog[open]')));
  button('Actions')?.click();
  check('clicking the DropdownMenu trigger opens a menu', await until(() => q('[role="menu"]')));
  q('[role="menu"]')?.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
  check('Escape closes the menu', await until(() => !q('[role="menu"]')));
  for (const role of ['switch', 'checkbox']) {
    const el = q(`[role="${role}"]`);
    const was = el?.getAttribute('aria-checked');
    el?.click();
    const flipped = await until(() => el?.getAttribute('aria-checked') !== was);
    check(
      `clicking the ${role} toggles aria-checked`,
      Boolean(was) && flipped,
      `${was} -> ${el?.getAttribute('aria-checked')}`,
    );
  }
  // A pointer move, not focus(): a hidden window never has focus, so focus events do not fire in it.
  button('Save')?.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerType: 'mouse'}));
  check('a pointer move over the Tooltip trigger shows the tooltip', await until(() => q('[role="tooltip"]'), 2000));
  button('Show toast')?.click();
  check('clicking Show toast shows a Toast', await until(() => q('.toast-item')));
  return checks;
};

window.__monolineSmoke = run()
  .catch((e: unknown) => [{name: 'the self-check ran to the end', ok: false, detail: String(e)}])
  .then(async (checks) => {
    const result = {ok: checks.every((c) => c.ok) && !errors.length, checks, errors, userAgent: navigator.userAgent};
    await window.__TAURI_INTERNALS__?.invoke('report', {json: JSON.stringify(result), code: result.ok ? 0 : 1});
    return result;
  });

export {};
