// Electron main process. `npm run build && npm start` opens the app. With MONOLINE_SMOKE=1 (set by
// scripts/install-smoke/desktop.ts) the window stays hidden, the renderer's self-check (src/smoke.ts) runs, and the
// process prints one JSON line and exits 0 when every check passed and the page logged no error.
import {fileURLToPath} from 'node:url';
import {app, BrowserWindow} from 'electron';

const smoke = process.env.MONOLINE_SMOKE === '1';
const page = fileURLToPath(new URL('dist/index.html', import.meta.url));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 960,
    height: 720,
    show: !smoke,
    // Electron's defaults, written out: the page gets no Node and runs in its own sandboxed world.
    webPreferences: {contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !smoke},
  });
  if (!smoke) return win.loadFile(page);

  const logged = {errors: [], warnings: []};
  win.webContents.on('console-message', ({level, message}) => {
    if (level === 'error' || level === 'warning') logged[`${level}s`].push(message);
  });
  win.webContents.on('render-process-gone', (_e, d) => finish({ok: false, errors: [`renderer gone: ${d.reason}`]}));
  const timer = setTimeout(() => finish({ok: false, errors: ['no result in 30 s']}), 30_000);
  function finish(result) {
    clearTimeout(timer);
    const ok = result.ok && !logged.errors.length;
    console.log(
      JSON.stringify({
        ...result,
        ok,
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        console: logged,
      }),
    );
    app.exit(ok ? 0 : 1);
  }
  try {
    await win.loadFile(page);
    finish(
      await win.webContents.executeJavaScript(
        'window.__monolineSmoke ?? {ok: false, errors: ["no self-check: src/smoke.ts is the empty stub; run scripts/install-smoke/desktop.ts"]}',
      ),
    );
  } catch (e) {
    finish({ok: false, errors: [String(e)]});
  }
});
