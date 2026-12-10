import {Links, Meta, Outlet, Scripts, ScrollRestoration} from 'react-router';
import {ThemeProvider, themeScript} from '@monoline/react';
import '@monoline/css/core.css'; // tokens, themes, base; then one file per component you use
import '@monoline/css/components/button.css';
import '@monoline/css/components/dialog.css';

export function Layout({children}: {children: React.ReactNode}) {
  return (
    // themeScript writes data-* to <html> before React loads, so keep suppressHydrationWarning and hard-code no data-* here.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* The same options as ThemeProvider, so a first visit is teal from the first frame. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: themeScript returns fixed code with allowlisted, escaped options. */}
        <script dangerouslySetInnerHTML={{__html: themeScript({accent: 'teal'})}} />
        <Meta />
        <Links />
      </head>
      <body>
        <ThemeProvider accent="teal">{children}</ThemeProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}
