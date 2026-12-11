import {themeScript} from '@monoline/react';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  // `tauri dev` opens this URL (build.devUrl in src-tauri/tauri.conf.json).
  server: {port: 5173, strictPort: true},
  plugins: [
    react(),
    {
      name: 'monoline-theme-script',
      // The same options as <ThemeProvider accent="teal"> in src/main.tsx, so the first paint is already teal
      // (ADR 0013). The CSP lives in tauri.conf.json; Tauri adds this inline script's hash to it at build time.
      transformIndexHtml: () => [{tag: 'script', children: themeScript({accent: 'teal'}), injectTo: 'head'}],
    },
  ],
});
