// The prop unions shared with @monoline/react. A type-only import of the web props does not work (ADR 0023,
// "Contracts"): it compiles 9 files of packages/react/src, which need the DOM lib, and its @types/react is a second
// copy. Until a DOM-free contracts file exists in a package, these are copies.

// spike: copied from packages/react/src/components/button/button.tsx (ButtonProps['variant'])
export type ButtonVariant = 'solid' | 'line' | 'ghost' | 'danger';
// spike: copied from packages/react/src/components/button/button.tsx and input/input.tsx (`size`)
export type Size = 'sm' | 'md' | 'lg';
// spike: copied from packages/react/src/components/theme-provider/theme-provider.tsx (Theme, without 'system')
export type ThemeName = 'warm' | 'dark' | 'midnight';
// spike: copied from packages/react/src/components/theme-provider/theme-provider.tsx (Accent)
export type Accent = 'orange' | 'rose' | 'amber' | 'green' | 'teal' | 'blue' | 'violet' | 'slate';
