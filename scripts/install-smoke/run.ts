#!/usr/bin/env node
// Clean-install smoke test. Packs @monoline/css and @monoline/react, installs the tarballs (not workspace links)
// into a fresh temp dir with React 18 and React 19, then per starter: copies in the representative set (demo.tsx),
// builds it, serves it, checks the served HTML for the inline themeScript, and opens it in headless Chrome
// (browser.ts). It also server-renders from both the ESM and CJS entry points and type-checks both under Node16
// resolution. Needs a prior `npm run build`, network access to the npm registry, and Chrome (outside a sandbox).
//   node scripts/install-smoke/run.ts [--react 18|19] [--starter vite|next|astro|react-router]   (default: all)
// Next.js App Router needs React 19, so that starter only runs against 19.
import {spawn, spawnSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {nextLayout} from '../../apps/docs/src/site/start-snippets.ts';
import {serveDist} from '../lib/cdp.ts';
import {checkInBrowser} from './browser.ts';

const root = resolve(new URL('../..', import.meta.url).pathname);
const arg = process.argv.indexOf('--react');
const majors = arg > 0 ? [process.argv[arg + 1]] : ['18', '19'];
const sArg = process.argv.indexOf('--starter');
const STARTERS: Record<string, string[]> = {
  vite: ['18', '19'],
  next: ['19'],
  astro: ['18', '19'],
  'react-router': ['18', '19'],
};
// Where each starter's demo file is (install-smoke overwrites it with demo.tsx), how its build is served, and whether
// that HTML is rendered on the server (Astro renders at build time; Vite only mounts in the browser).
type Serve = {demo: string; ssr: boolean} & ({static: string} | {server: string[]; port: (p: number) => string[]});
const SERVE: Record<string, Serve> = {
  vite: {demo: 'src/demo.tsx', ssr: false, static: 'dist'},
  next: {demo: 'app/demo.tsx', ssr: true, server: ['next', 'start'], port: (p) => ['-p', `${p}`, '-H', '127.0.0.1']},
  astro: {demo: 'src/components/Demo.tsx', ssr: true, static: 'dist'},
  // react-router-serve reads PORT from the environment.
  'react-router': {
    demo: 'app/demo.tsx',
    ssr: true,
    server: ['react-router-serve', 'build/server/index.js'],
    port: () => [],
  },
};
const starters = sArg > 0 ? [process.argv[sArg + 1]] : Object.keys(STARTERS);
for (const st of starters)
  if (!STARTERS[st]) {
    console.error(`unknown starter ${st}`);
    process.exit(2);
  }
for (const m of majors)
  if (!['18', '19'].includes(m)) {
    console.error('--react takes 18 or 19');
    process.exit(2);
  }
if (!existsSync(join(root, 'packages/react/dist/index.js'))) {
  console.error('Build first: npm run build');
  process.exit(2);
}

const work = mkdtempSync(join(tmpdir(), 'monoline-smoke-'));
const cache = join(work, 'npm-cache');
const env = {
  ...process.env,
  npm_config_cache: cache,
  npm_config_update_notifier: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
};
const sh = (cmd: string, args: string[], cwd: string) => {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    env,
  });
  if (r.status !== 0) {
    process.stderr.write(`${r.stdout}${r.stderr}`);
    throw new Error(`failed: ${cmd} ${args.join(' ')}`);
  }
  return r.stdout;
};

// The two packages a consumer installs, packed exactly as npm would publish them.
const tarballs = ['css', 'react'].map((p) => {
  const out = JSON.parse(sh('npm', ['pack', '--json', '--pack-destination', work], join(root, 'packages', p)));
  return join(work, out[0].filename);
});

// Server render of the built entry points. A bare `require`/`import` of the package must not touch window.
const ssr = `
import {createRequire} from 'node:module';
import {renderToString} from 'react-dom/server';
import {createElement as h} from 'react';
import * as esm from '@monoline/react';
const cjs = createRequire(import.meta.url)('@monoline/react');
for (const [name, m] of [['esm', esm], ['cjs', cjs]]) {
  const html = renderToString(h(m.Dialog, null, h(m.DialogTrigger, {asChild: true}, h(m.Button, {variant: 'solid'}, 'Open'))));
  if (!/<button[^>]*class="[^"]*btn/.test(html) || !html.includes('Open')) throw new Error(name + ' render lost the Button: ' + html);
  console.log('ssr ok (' + name + '):', html.length, 'bytes');
}
`;

// The Next starter's root layout IS the guide's `nextLayout` snippet (ADR 0013), so building the starter builds the
// snippet. Exact text equality, minus the one biome-ignore line the repo's lint needs: any edit to either file
// (script options, ThemeProvider props, suppressHydrationWarning, imports) fails here until the other matches.
const sameAsGuide = () => {
  const file = readFileSync(join(root, 'examples/starters/next/app/layout.tsx'), 'utf8');
  const lines = file.trimEnd().split('\n');
  if (lines.filter((l) => !l.includes('biome-ignore')).join('\n') !== nextLayout)
    throw new Error(
      'examples/starters/next/app/layout.tsx differs from nextLayout in apps/docs/src/site/start-snippets.ts',
    );
};

const freePort = () =>
  new Promise<number>((done, fail) => {
    const s = createServer().listen(0, () => {
      const {port} = s.address() as {port: number};
      s.close(() => done(port));
    });
    s.on('error', fail);
  });

// Serves a built starter the way it ships: its own server where it has one, a static host for a built folder.
const start = async (starter: string, dir: string) => {
  const how = SERVE[starter];
  if ('static' in how) {
    const {server, base} = await serveDist(join(dir, how.static));
    return {url: base, log: () => '', stop: () => server.close()};
  }
  const port = await freePort();
  console.log(`$ ${how.server.join(' ')} (port ${port})`);
  const [bin, ...args] = how.server;
  const child = spawn(process.execPath, [join(dir, 'node_modules/.bin', bin), ...args, ...how.port(port)], {
    cwd: dir,
    env: {...env, PORT: `${port}`},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  child.on('exit', (code) => (log += `\n[exited ${code}]`));
  return {url: `http://127.0.0.1:${port}/`, log: () => log, stop: () => child.kill()};
};

// Fetches / until the server answers (a fresh `next start` takes a second or two).
const get = async (url: string, log: () => string) => {
  for (const end = Date.now() + 30_000; ; await new Promise((ok) => setTimeout(ok, 250))) {
    if (log().includes('[exited')) throw new Error(`the server stopped:\n${log()}`);
    if (Date.now() > end) throw new Error(`nothing answered on ${url} in 30 s:\n${log()}`);
    const r = await fetch(url).catch(() => null);
    if (r && !r.ok) throw new Error(`GET / answered ${r.status}:\n${(await r.text()).slice(0, 2000)}\n${log()}`);
    if (r) return r.text();
  }
};

// Checks the HTML a visitor gets before any JavaScript runs. Fails with the part of the HTML that was wrong.
const checkHtml = (starter: string, dir: string, html: string) => {
  // The script text the installed tarball produces, computed in Node, must appear verbatim in <head>.
  const script = sh(
    'node',
    [
      '--input-type=module',
      '-e',
      "import {themeScript} from '@monoline/react'; process.stdout.write(themeScript({accent: 'teal'}))",
    ],
    dir,
  );
  const head = html.match(/<head[^>]*>[\s\S]*?<\/head>/)?.[0] ?? '';
  const htmlTag = html.match(/<html[^>]*>/)?.[0] ?? '';
  const body = html.match(/<body[\s\S]*<\/body>/)?.[0] ?? '';
  const checks: [string, boolean, string][] = [
    ['<head> holds themeScript({accent: "teal"}) inline', head.includes(`>${script}</script>`), head],
    // Reads themeScript's internals (the app options it serialises as `a=`): guards against a script that ignores
    // the option and so still matches itself above. Update it if theme-script.ts changes that variable.
    ['the script serialises the teal option', script.includes('a={"accent":"teal"}'), script],
    ['<html> has no hard-coded data-theme', htmlTag !== '' && !/data-theme/.test(htmlTag), htmlTag],
  ];
  if (starter === 'next')
    checks.push(
      ['Card rendered on the server', /class="card"/.test(body) && body.includes('Rendered on the server'), body],
      ['Badge rendered on the server', /class="badge badge-accent"[^>]*>New</.test(body), body],
      ['Alert rendered on the server', /class="alert"/.test(body) && body.includes('Server alert'), body],
      ['Button rendered on the server', /<button[^>]*class="btn[^"]*"[^>]*>[\s\S]*?Server button/.test(body), body],
      ['the Demo dialog trigger', /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Open dialog/.test(body), body],
    );
  const bad = checks.filter(([, ok]) => !ok);
  for (const [what, , snippet] of bad) console.error(`not found: ${what}\n--- in:\n${snippet.slice(0, 3000)}\n---`);
  if (bad.length) throw new Error(`${bad.length} of ${checks.length} served-HTML checks failed`);
  return `served html ok: ${checks.length} checks, ${html.length} bytes`;
};

let failed = false;
if (starters.includes('next'))
  try {
    sameAsGuide();
    console.log('next layout = guide nextLayout');
  } catch (e) {
    failed = true;
    console.error(`FAIL next snippet: ${(e as Error).message}\n`);
  }
for (const [starter, major] of starters.flatMap((st) =>
  majors.filter((m) => STARTERS[st].includes(m)).map((m) => [st, m]),
)) {
  const dir = join(work, `${starter}-react${major}`);
  const t0 = Date.now();
  try {
    cpSync(join(root, 'examples/starters', starter), dir, {
      recursive: true,
      filter: (s) => !/node_modules|\/dist$/.test(s),
    });
    cpSync(join(root, 'scripts/install-smoke/demo.tsx'), join(dir, SERVE[starter].demo)); // the representative set
    const pkgFile = join(dir, 'package.json');
    const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
    Object.assign(pkg.dependencies, {react: `^${major}`, 'react-dom': `^${major}`});
    Object.assign(pkg.devDependencies, {'@types/react': `^${major}`, '@types/react-dom': `^${major}`});
    for (const t of tarballs) pkg.dependencies[t.includes('-css-') ? '@monoline/css' : '@monoline/react'] = `file:${t}`;
    writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
    sh('npm', ['install', '--no-audit', '--no-fund'], dir);
    const installed = JSON.parse(readFileSync(join(dir, 'node_modules/react/package.json'), 'utf8')).version;
    if (!installed.startsWith(`${major}.`)) throw new Error(`wanted React ${major}, got ${installed}`);
    sh('npm', ['run', 'build'], dir); // each starter's own build, with type checking where it has one
    const site = await start(starter, dir);
    try {
      console.log(checkHtml(starter, dir, await get(site.url, site.log)));
      console.log(await checkInBrowser(site.url, {ssr: SERVE[starter].ssr}));
    } finally {
      site.stop();
    }
    writeFileSync(join(dir, 'ssr.mjs'), ssr);
    console.log(sh('node', ['ssr.mjs'], dir).trim());
    // Node16/NodeNext resolution of the installed tarball: CommonJS (.cts) and ESM (.mts) must both get real types.
    console.log(sh('node', [join(root, 'scripts/check-package-types.ts'), '--project', dir], root).trim());
    console.log(`PASS ${starter} react ${installed} (${Math.round((Date.now() - t0) / 1000)} s)\n`);
  } catch (e) {
    failed = true;
    console.error(`FAIL ${starter} react ${major}: ${(e as Error).message}\n`);
  }
}
if (process.env.KEEP_SMOKE_DIR) console.log(`kept ${work}`);
else rmSync(work, {recursive: true, force: true});
process.exit(failed ? 1 : 0);
