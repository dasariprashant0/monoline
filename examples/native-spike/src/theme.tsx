import {createContext, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {AccessibilityInfo, Platform} from 'react-native';
import native from '../../../packages/tokens/dist/native.json';
import type {Accent, ThemeName} from './contracts';

export type Colors = (typeof native.colors)['warm']['orange'];
export type Values = typeof native.values;

/** What `useTheme()` returns: the resolved colours of the current theme and accent, and the unthemed values. */
export interface ThemeValue {
  theme: ThemeName;
  accent: Accent;
  colors: Colors;
  values: Values;
  /** Monospace on every platform. DM Mono is a web font; a device has to bundle it (ADR 0023). */
  font: string;
}

const font = Platform.select({ios: 'Menlo', android: 'monospace', default: 'ui-monospace, monospace'});
const resolve = (theme: ThemeName, accent: Accent): ThemeValue => ({
  theme,
  accent,
  colors: native.colors[theme][accent],
  values: native.values,
  font,
});

const ThemeContext = createContext<ThemeValue>(resolve('warm', 'orange'));

export interface ThemeProviderProps {
  /** `warm` (default), `dark` or `midnight`. Change it to switch the theme below. */
  theme?: ThemeName | undefined;
  /** One of the eight accent presets. Default `orange`. */
  accent?: Accent | undefined;
  children?: ReactNode | undefined;
}

/** Gives every component below it the token values of one theme and accent, read from `packages/tokens/dist/native.json`. */
export function ThemeProvider({theme = 'warm', accent = 'orange', children}: ThemeProviderProps) {
  const value = useMemo(() => resolve(theme, accent), [theme, accent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The current theme's colours and values. Outside a ThemeProvider: warm and orange. */
export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

/** True while the user asks for reduced motion: the device setting, which stands in for `prefers-reduced-motion`. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => live && setReduced(r));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
