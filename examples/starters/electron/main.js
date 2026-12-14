// Electron main process. `npm run build && npm start` opens the app. With MONOLINE_SMOKE=1 (set by
// scripts/install-smoke/desktop.ts) the window stays hidden, the renderer's self-check (src/smoke.ts) runs, and the
// process prints one JSON line and exits 0 when every check passed, the page logged no error and every file it asked
// for was found.
import {isAbsolute, join, relative} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {app, BrowserWindow, net, protocol} from 'electron';

const smoke = process.env.MONOLINE_SMOKE === '1';
const dist = fileURLToPath(new URL('dist/', import.meta.url));

// The app is served from app://bundle/, not file://: under file:// a CSP 'self' matches every file: URL on the disk
// (Electron security checklist, item 18). `standard` and `secure` give the scheme an origin, so module scripts load.
protocol.registerSchemesAsPrivileged([{scheme: 'app', privileges: {standard: true, secure: true}}]);

const missing = []; // requests the app asked for and dist/ does not have; the smoke fails on any
app.whenReady().then(async () => {
  protocol.handle('app', async (request) => {
    const {host, pathname} = new URL(request.url);
    const file = join(dist, decodeURIComponent(pathname));
    const inside = relative(dist, file);
    const found =
      host === 'bundle' && !inside.startsWith('..') && !isAbsolute(inside)
        ? await net.fetch(pathToFileURL(file).toString()).catch(() => null)
        : null;
    if (found?.ok) return found;
    missing.push(request.url);
    return new Response(null, {status: 404});
  });

  const win = new BrowserWindow({
    width: 960,
    height: 720,
    show: !smoke,
    // These three are Electron's defaults, written out: no Node in the page, a separate JavaScript world for any
    // preload (there is none), and the renderer in the OS sandbox.
    webPreferences: {contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !smoke},
  });
  // The page never opens windows or navigates away (Electron security checklist, items 13 and 14).
  win.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  const page = 'app://bundle/index.html';
  if (!smoke) return win.loadURL(page);

  // Errors fail the run; warnings are reported in the JSON and do not.
  const logged = {errors: [], warnings: []};
  win.webContents.on('console-message', ({level, message}) => {
    if (level === 'warning') logged.warnings.push(message);
    else if (level === 'error' || typeof level !== 'string') logged.errors.push(message);
  });
  win.webContents.on('render-process-gone', (_e, d) => finish({ok: false, errors: [`renderer gone: ${d.reason}`]}));
  const timer = setTimeout(() => finish({ok: false, errors: ['no result in 30 s']}), 30_000);
  function finish(result) {
    clearTimeout(timer);
    const ok = result.ok && !logged.errors.length && !missing.length;
    const {electron, chrome} = process.versions;
    console.log(JSON.stringify({...result, ok, electron, chrome, console: logged, missing}));
    app.exit(ok ? 0 : 1);
  }
  try {
    await win.loadURL(page);
    const result = await win.webContents.executeJavaScript(
      'window.__monolineSmoke ?? {ok: false, errors: ["no self-check: src/smoke.ts is the empty stub; run scripts/install-smoke/desktop.ts"]}',
    );
    await new Promise((done) => setTimeout(done, 100)); // let console-message events still in flight arrive
    finish(result);
  } catch (e) {
    finish({ok: false, errors: [String(e)]});
  }
});
