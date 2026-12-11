import {createHash} from 'node:crypto';
import {themeScript} from '@monoline/react';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// The same options as <ThemeProvider accent="teal"> in src/main.tsx, so the first paint is already teal (ADR 0013).
const script = themeScript({accent: 'teal'});
// The CSP allows this one inline script by its hash (change the options or upgrade Monoline and the hash follows),
// and data: images, which Monoline's CSS uses for the paper texture and the Select chevron.
const hash = createHash('sha256').update(script).digest('base64');

export default defineConfig({
  base: './', // the app loads dist/index.html from file://, so asset URLs must be relative
  plugins: [
    react(),
    {
      name: 'monoline-theme-script',
      transformIndexHtml: (_html, ctx) => [
        // Build only: the dev server injects inline scripts of its own.
        ...(ctx.server
          ? []
          : [
              {
                tag: 'meta',
                attrs: {
                  'http-equiv': 'Content-Security-Policy',
                  content: `default-src 'self'; script-src 'self' 'sha256-${hash}'; img-src 'self' data:`,
                },
                injectTo: 'head-prepend' as const,
              },
            ]),
        {tag: 'script', children: script, injectTo: 'head' as const},
      ],
    },
  ],
});
