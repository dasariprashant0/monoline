// Opens a served starter in headless Chrome (scripts/lib/cdp.ts) and checks what a visitor gets: the representative
// set (demo.tsx) in the server HTML with JavaScript off, then hydrated with no console errors, the Dialog opening on a
// click, and the first paint's data-accent equal to the hydrated one.
import {type CdpMessage, launchChrome} from '../lib/cdp.ts';

// One selector per part of the representative set, as each part renders in the DOM.
const SET: [string, string][] = [
  ['Dialog trigger', 'button[aria-haspopup="dialog"]'],
  ['Field + Input', 'input[type="email"]'],
  ['Switch', '[role="switch"]'],
  ['Checkbox', 'input[type="checkbox"], [role="checkbox"]'],
  ['Select', '[aria-haspopup="listbox"], [role="combobox"]'],
  ['Tabs', '[role="tablist"] [role="tab"]'],
  ['DropdownMenu trigger', '[aria-haspopup="menu"]'],
  ['Tooltip trigger', 'button'],
  ['Toast trigger', 'button'],
  ['Slider', '[role="slider"]'],
];
// Text that proves the right element matched where a selector alone is loose.
const TEXT = ['Open dialog', 'Email', 'Weekly digest', 'Replies', 'Sync every', 'Actions', 'Save', 'Show toast'];
// Parts that only exist once React runs: Radix renders the toast viewport on the client.
const CLIENT_ONLY: [string, string][] = [['Toast viewport', '[role="region"][aria-label^="Notifications"]']];

const missing = (parts: [string, string][]) =>
  `JSON.stringify([${parts.map(([n, s]) => `[${JSON.stringify(n)}, !!document.querySelector(${JSON.stringify(s)})]`).join(',')}]
    .filter(([, ok]) => !ok).map(([n]) => n)
    .concat(${JSON.stringify(TEXT)}.filter((t) => !document.body.textContent.includes(t))))`;

// Runs before any page script: records every data-accent value written to <html>, and whether <body> existed yet
// (it does not while the inline script in <head> runs, so that write happens before the first paint).
const RECORDER = `window.__accents = [];
new MutationObserver((ms) => { for (const m of ms) if (m.target === document.documentElement)
  window.__accents.push({v: document.documentElement.getAttribute('data-accent'), body: !!document.body}); })
  .observe(document, {attributes: true, subtree: true, attributeFilter: ['data-accent']});`;

const until = async (what: string, test: () => Promise<boolean>, ms = 15_000) => {
  for (const end = Date.now() + ms; !(await test()); await new Promise((r) => setTimeout(r, 100)))
    if (Date.now() > end) throw new Error(`timed out after ${ms / 1000} s waiting for ${what}`);
};

export async function checkInBrowser(url: string, {ssr}: {ssr: boolean}) {
  const b = await launchChrome({label: 'monoline-smoke-chrome'});
  const errors: string[] = [];
  let loaded = false;
  b.listeners.push((msg: CdpMessage) => {
    if (msg.sessionId !== b.sessionId) return;
    const p = msg.params;
    if (msg.method === 'Page.loadEventFired') loaded = true;
    else if (msg.method === 'Runtime.exceptionThrown')
      errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    else if (msg.method === 'Runtime.consoleAPICalled' && p.type === 'error')
      errors.push(p.args.map((a: {value?: unknown; description?: string}) => a.value ?? a.description).join(' '));
    // Failed requests (a missing chunk or stylesheet); the browser's own favicon request is not the app's.
    else if (msg.method === 'Log.entryAdded' && p.entry.level === 'error' && !/favicon\.ico/.test(p.entry.url ?? ''))
      errors.push(`${p.entry.text} ${p.entry.url ?? ''}`);
  });
  const open = async () => {
    loaded = false;
    await b.cdp('Page.navigate', {url});
    await until('the load event', async () => loaded);
  };
  try {
    await b.cdp('Page.enable');
    await b.cdp('Runtime.enable');
    await b.cdp('Log.enable');
    if (ssr) {
      await b.cdp('Emulation.setScriptExecutionDisabled', {value: true});
      await open();
      const lost: string[] = await b.evaluate(missing(SET)).then(JSON.parse);
      if (lost.length) throw new Error(`server HTML (JavaScript off) lacks: ${lost.join(', ')}`);
      await b.cdp('Emulation.setScriptExecutionDisabled', {value: false});
    }
    await b.cdp('Page.addScriptToEvaluateOnNewDocument', {source: RECORDER});
    await open();
    // Hydrated (or mounted) once React has attached its fiber to the dialog trigger.
    const trigger = `document.querySelector('button[aria-haspopup="dialog"]')`;
    await until('React to hydrate the dialog trigger', () =>
      b.evaluate(`!!${trigger} && Object.keys(${trigger}).some((k) => k.startsWith('__reactFiber'))`),
    );
    await new Promise((r) => setTimeout(r, 300)); // effects: ThemeProvider writes <html> after load
    const lost: string[] = await b.evaluate(missing([...SET, ...CLIENT_ONLY])).then(JSON.parse);
    if (lost.length) throw new Error(`hydrated page lacks: ${lost.join(', ')}`);
    await b.evaluate(`${trigger}.click()`);
    await until('the dialog to open', () =>
      b.evaluate(
        `document.querySelector('dialog')?.open === true && document.querySelector('dialog').textContent.includes('Hello from Monoline')`,
      ),
    );
    const {seen, now} = await b
      .evaluate(`JSON.stringify({seen: window.__accents, now: document.documentElement.getAttribute('data-accent')})`)
      .then(JSON.parse);
    const first = seen[0];
    if (!first || first.body) throw new Error(`no data-accent before <body>: ${JSON.stringify(seen)}`);
    if (now !== 'teal' || seen.some((s: {v: string}) => s.v !== now))
      throw new Error(`data-accent changed after the first paint: ${seen.map((s: {v: string}) => s.v).join(' -> ')}`);
    if (errors.length) throw new Error(`console errors:\n${errors.map((e) => e.slice(0, 400)).join('\n')}`);
    return `browser ok: ${ssr ? 'server HTML has the set, ' : ''}hydrated, dialog opens, first-paint accent ${first.v} = hydrated ${now}, 0 console errors`;
  } finally {
    b.close();
  }
}
