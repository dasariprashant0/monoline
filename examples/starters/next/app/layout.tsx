import type {ReactNode} from 'react';
import '@monoline/css/core.css';
import '@monoline/css/components/button.css';
import '@monoline/css/components/dialog.css';
import {ThemeProvider, themeScript} from '@monoline/react';

export default function RootLayout({children}: {children: ReactNode}) {
  return (
    // themeScript writes data-* to <html> before React loads, so keep suppressHydrationWarning and hard-code no data-* here.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The same options as ThemeProvider, so a first visit is teal from the first frame. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: themeScript returns fixed code with allowlisted, escaped options. */}
        <script dangerouslySetInnerHTML={{__html: themeScript({accent: 'teal'})}} />
      </head>
      <body>
        <ThemeProvider accent="teal">{children}</ThemeProvider>
      </body>
    </html>
  );
}
