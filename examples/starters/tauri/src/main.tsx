import './smoke'; // first, so the desktop smoke sees <html> before React renders; an empty file in the starter
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {ThemeProvider} from '@monoline/react';
import '@monoline/css/core.css'; // tokens, themes, base; then one file per component you use
import '@monoline/css/components/button.css';
import '@monoline/css/components/dialog.css';
import {Demo} from './demo';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider accent="teal">
      <Demo />
    </ThemeProvider>
  </StrictMode>,
);
