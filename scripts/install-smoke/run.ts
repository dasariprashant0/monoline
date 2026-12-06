#!/usr/bin/env node
// Clean-install smoke test. Packs @monoline/css and @monoline/react, installs the tarballs (not workspace links)
// into a fresh temp dir with React 18 and React 19, then builds the Vite starter and server-renders from
// both the ESM and CJS entry points and type-checks both under Node16 resolution.  Needs a prior `npm run build` and network access to the npm registry.
//   node scripts/install-smoke/run.ts [--react 18|19] [--starter vite|next|astro|react-router]   (default: all)
// Next.js App Router needs React 19, so that starter only runs against 19. Next is also served with `next start`
// and its HTML checked for the inline themeScript and the Server Component render.
import {spawn, spawnSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {nextLayout} from '../../apps/docs/src/site/start-snippets.ts';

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

// Serve the built Next app and check the HTML a visitor gets before any JavaScript runs.
const serveNext = async (dir: string) => {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}/`;
  console.log(`$ next start -p ${port}`);
  const server = spawn(
    process.execPath,
    [join(dir, 'node_modules/next/dist/bin/next'), 'start', '-p', `${port}`, '-H', '127.0.0.1'],
    {cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe']},
  );
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  try {
    let html = '';
    for (const end = Date.now() + 30_000; !html; ) {
      if (server.exitCode !== null) throw new Error(`next start exited ${server.exitCode}:\n${log}`);
      if (Date.now() > end) throw new Error(`next start did not answer on ${url} in 30 s:\n${log}`);
      const r = await fetch(url).catch(() => null);
      if (r && !r.ok) throw new Error(`GET / answered ${r.status}:\n${(await r.text()).slice(0, 2000)}\n${log}`);
      if (r) html = await r.text();
      else await new Promise((ok) => setTimeout(ok, 250));
    }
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
    const head = html.match(/<head>[\s\S]*?<\/head>/)?.[0] ?? '';
    const htmlTag = html.match(/<html[^>]*>/)?.[0] ?? '';
    const body = html.match(/<body[\s\S]*<\/body>/)?.[0] ?? '';
    const checks: [string, boolean, string][] = [
      ['<head> holds themeScript({accent: "teal"}) inline', head.includes(`>${script}</script>`), head],
      ['the script serialises the teal option', script.includes('a={"accent":"teal"}'), script],
      ['<html> has no hard-coded data-theme', htmlTag !== '' && !/data-theme/.test(htmlTag), htmlTag],
      ['Card rendered on the server', /class="card"/.test(body) && body.includes('Rendered on the server'), body],
      ['Badge rendered on the server', /class="badge badge-accent"[^>]*>New</.test(body), body],
      ['Alert rendered on the server', /class="alert"/.test(body) && body.includes('Server alert'), body],
      ['Button rendered on the server', /<button[^>]*class="btn[^"]*"[^>]*>[\s\S]*?Server button/.test(body), body],
      ['the Demo dialog trigger', /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Open dialog/.test(body), body],
    ];
    const bad = checks.filter(([, ok]) => !ok);
    for (const [what, , snippet] of bad) console.error(`not found: ${what}\n--- in:\n${snippet.slice(0, 3000)}\n---`);
    if (bad.length) throw new Error(`${bad.length} of ${checks.length} served-HTML checks failed`);
    console.log(`served html ok: ${checks.length} checks, ${html.length} bytes`);
  } finally {
    server.kill();
  }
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
    if (starter === 'next') await serveNext(dir);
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
