import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {themeScript} from '@monoline/react';

// No server renders this app, so the theme script goes into index.html at build time. Give it the same options as
// ThemeProvider in src/main.tsx, so a first visit is teal from the first frame.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'monoline-theme-script',
      transformIndexHtml: () => [{tag: 'script', children: themeScript({accent: 'teal'}), injectTo: 'head'}],
    },
  ],
});
