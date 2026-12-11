import {ThemeProvider} from '@monoline/react';
import {Demo} from './Demo';

// One island holds the provider and what it themes: Astro does not share React context between islands.
export function App() {
  return (
    <ThemeProvider accent="teal">
      <Demo />
    </ThemeProvider>
  );
}
