#!/usr/bin/env node
// Desktop-shell smoke (ADR 0022). Packs @monoline/css and @monoline/react, installs the tarballs into a copy of
// examples/starters/electron and examples/starters/tauri in a temp dir, builds each app with its self-check
// (src/smoke.ts, VITE_MONOLINE_SMOKE=1) and runs it: the check runs inside the shell's own web view and the app
// prints one JSON line and exits with its code.
//   node scripts/install-smoke/desktop.ts [--app electron|tauri]   (default: both)
// Needs a prior `npm run build`, the npm registry, and (Electron) the Electron binary download from GitHub, about
// 100 MB into the temp dir. Tauri needs a Rust toolchain (cargo); without one it builds the web frontend, checks it,
// and reports the app run as skipped. Run outside the sandbox: Electron and the Tauri app open a window.
import {spawn, spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {delimiter, join, resolve} from 'node:path';

const root = resolve(new URL('../..', import.meta.url).pathname);
const APPS = ['electron', 'tauri'];
const aArg = process.argv.indexOf('--app');
const apps = aArg > 0 ? [process.argv[aArg + 1]] : APPS;
for (const a of apps)
  if (!APPS.includes(a ?? '')) {
    console.error('--app takes electron or tauri');
    process.exit(2);
  }
if (!existsSync(join(root, 'packages/react/dist/index.js'))) {
  console.error('Build first: npm run build');
  process.exit(2);
}
// One self-check for both shells, so a pass means the same thing in Chromium and WKWebView.
const smokeFile = (app: string) => readFileSync(join(root, 'examples/starters', app, 'src/smoke.ts'), 'utf8');
if (smokeFile('electron') !== smokeFile('tauri')) {
  console.error('examples/starters/{electron,tauri}/src/smoke.ts differ; keep them identical');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'monoline-desktop-'));
const cargoBin = join(homedir(), '.cargo/bin');
const env = {
  ...process.env,
  PATH: [process.env.PATH, cargoBin].join(delimiter),
  npm_config_cache: join(work, 'npm-cache'),
  npm_config_update_notifier: 'false',
  electron_config_cache: join(work, 'electron-cache'), // the binary zip lands here, not in ~/Library/Caches
  // Rust output is kept between runs (a first build compiles about 400 crates); it is never inside the repo.
  CARGO_TARGET_DIR: join(tmpdir(), 'monoline-desktop-cargo-target'),
  VITE_MONOLINE_SMOKE: '1',
};
const sh = (cmd: string, args: string[], cwd: string) => {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, {cwd, encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024});
  if (r.status !== 0) {
    process.stderr.write(`${r.stdout}${r.stderr}`);
    throw new Error(`failed: ${cmd} ${args.join(' ')}`);
  }
  return r.stdout;
};
const timed = async <T>(label: string, times: Record<string, string>, fn: () => T): Promise<Awaited<T>> => {
  const t0 = Date.now();
  const out = await fn();
  times[label] = `${((Date.now() - t0) / 1000).toFixed(1)} s`;
  return out;
};
const size = (path: string) => (existsSync(path) ? sh('du', ['-sh', path], root).split('\t')[0] : 'none');

// Run the built app and read the one JSON line its self-check prints.
const runApp = (cmd: string, args: string[], cwd: string) =>
  new Promise<{code: number | null; result: {ok?: boolean} | null; log: string}>((done) => {
    console.log(`$ ${cmd} ${args.join(' ')}`);
    const p = spawn(cmd, args, {cwd, env: {...env, MONOLINE_SMOKE: '1'}, stdio: ['ignore', 'pipe', 'pipe']});
    let log = '';
    p.stdout.on('data', (d) => (log += d));
    p.stderr.on('data', (d) => (log += d));
    const timer = setTimeout(() => p.kill(), 120_000); // a first Tauri launch, or Electron fetching a missing binary
    p.on('close', (code) => {
      clearTimeout(timer);
      const line = log.split('\n').find((l) => l.startsWith('{"ok"'));
      done({code, result: line ? JSON.parse(line) : null, log});
    });
  });

const tarballs = ['css', 'react'].map((p) => {
  const out = JSON.parse(sh('npm', ['pack', '--json', '--pack-destination', work], join(root, 'packages', p)));
  return join(work, out[0].filename);
});

const THEME_SCRIPT = "import {themeScript} from '@monoline/react'; process.stdout.write(themeScript({accent: 'teal'}))";
const hasCargo = () => spawnSync('cargo', ['--version'], {env}).status === 0;

let failed = false;
for (const app of apps as string[]) {
  const dir = join(work, app);
  const times: Record<string, string> = {};
  try {
    cpSync(join(root, 'examples/starters', app), dir, {
      recursive: true,
      filter: (s) => !/node_modules|\/dist$|\/target$|\/gen$/.test(s),
    });
    const pkgFile = join(dir, 'package.json');
    const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
    for (const t of tarballs) pkg.dependencies[t.includes('-css-') ? '@monoline/css' : '@monoline/react'] = `file:${t}`;
    writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
    await timed('install', times, () => sh('npm', ['install', '--no-audit', '--no-fund'], dir));
    // The built page must hold, verbatim, the script the installed tarball produces for the starter's options.
    const headHasScript = () => {
      const script = sh('node', ['--input-type=module', '-e', THEME_SCRIPT], dir);
      const head = readFileSync(join(dir, 'dist/index.html'), 'utf8').match(/<head>[\s\S]*?<\/head>/)?.[0] ?? '';
      if (!head.includes(`<script>${script}</script>`))
        throw new Error(`dist/index.html <head> lacks themeScript:\n${head}`);
    };

    if (app === 'electron') {
      // Electron 45 has no postinstall: the binary comes on first launch, or from its install.js now.
      await timed('download', times, () => sh(process.execPath, [join(dir, 'node_modules/electron/install.js')], dir));
      await timed('build', times, () => sh('npm', ['run', 'build'], dir));
      headHasScript();
      const bin = join(dir, 'node_modules/.bin/electron');
      const run = await timed('run', times, () => runApp(bin, ['.'], dir));
      console.log(
        JSON.stringify({
          app,
          times,
          electronDist: size(join(dir, 'node_modules/electron/dist')),
          download: size(env.electron_config_cache),
        }),
      );
      console.log(run.result ? JSON.stringify(run.result, null, 2) : run.log);
      if (run.code !== 0 || !run.result?.ok) throw new Error(`the app exited ${run.code}`);
    } else if (!hasCargo()) {
      // Without Rust only the web frontend can be proven: it builds from the tarball with the theme script inline.
      await timed('build', times, () => sh('npm', ['run', 'build'], dir));
      headHasScript();
      console.log(JSON.stringify({app, times}));
      console.log('SKIP tauri app run: cargo not found (install Rust: https://rustup.rs), web frontend built\n');
      continue;
    } else {
      // The Tauri CLI runs `npm run build` (beforeBuildCommand), then cargo with the custom-protocol feature on.
      await timed('build', times, () => sh('npx', ['tauri', 'build', '--debug', '--no-bundle'], dir));
      headHasScript();
      const bin = join(env.CARGO_TARGET_DIR, 'debug/monoline-starter-tauri');
      const run = await timed('run', times, () => runApp(bin, [], dir));
      console.log(JSON.stringify({app, times, binary: size(bin), cargoTarget: size(env.CARGO_TARGET_DIR)}));
      console.log(run.result ? JSON.stringify(run.result, null, 2) : run.log);
      if (run.code !== 0 || !run.result?.ok) throw new Error(`the app exited ${run.code}`);
    }
    console.log(`PASS ${app}\n`);
  } catch (e) {
    failed = true;
    console.error(`FAIL ${app}: ${(e as Error).message}\n`);
  }
}
if (process.env.KEEP_SMOKE_DIR) console.log(`kept ${work}`);
else rmSync(work, {recursive: true, force: true});
process.exit(failed ? 1 : 0);
