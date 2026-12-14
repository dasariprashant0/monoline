import {forwardRef, type ComponentRef, useState, type ReactNode} from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';
import type {ButtonVariant, Size} from './contracts';
import {useTheme, type Colors} from './theme';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style' | 'disabled'> {
  /** Default `solid`: the one main action per view. `line` for the rest, `ghost` for inline links, `danger` for destructive. */
  variant?: ButtonVariant | undefined;
  /** `md` (default), `sm` for dense rows, or `lg` for prominent calls to action. Same heights as Input. */
  size?: Size | undefined;
  /** Shows a spinner, sets `aria-busy` and ignores presses. The label stays so the width does not jump. */
  loading?: boolean | undefined;
  /** Dims the button and ignores presses. */
  disabled?: boolean | undefined;
  /** The label. A string is wrapped in a Text with the button's type. */
  children?: ReactNode | undefined;
  style?: StyleProp<ViewStyle> | undefined;
}

// A Record over the union: a variant added to the contract without colours fails tsc, which the web needs a check for.
const look: Record<
  ButtonVariant,
  (c: Colors, hover: boolean) => {bg?: string; fg: string; border?: string; line?: string}
> = {
  solid: (c, hover) => ({bg: hover ? c['ink-2'] : c.foreground, fg: c.background}),
  line: (c, hover) => (hover ? {bg: c.foreground, fg: c.background} : {fg: c.foreground, border: c.foreground}),
  ghost: (c, hover) => ({fg: c.foreground, line: hover ? c.foreground : c.muted}),
  danger: (c, hover) => (hover ? {bg: c.danger, fg: c.background} : {fg: c.danger, border: c.danger}),
};

/**
 * A Pressable with Monoline's button look and `role="button"`. One `solid` button per view.
 * @example <Button variant="line" onPress={save}>Save</Button>
 */
export const Button = forwardRef<ComponentRef<typeof View>, ButtonProps>(function Button(
  {variant = 'solid', size = 'md', loading = false, disabled = false, children, style, onHoverIn, onHoverOut, ...rest},
  ref,
) {
  const {colors: c, values: v, font} = useTheme();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const blocked = disabled || loading;
  const k = look[variant](c, hover && !blocked);
  const ghost = variant === 'ghost';
  const height = {sm: v['control-sm'], md: v['control-md'], lg: v['control-lg']}[size];
  const pad = {sm: v.s3, md: v.s5, lg: v.s6}[size];
  const fontSize = {sm: v['text-xs'], md: v['text-sm'], lg: v['text-base']}[size];
  return (
    <Pressable
      ref={ref}
      role="button"
      disabled={blocked}
      aria-disabled={blocked}
      aria-busy={loading}
      onHoverIn={(e) => {
        setHover(true);
        onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setHover(false);
        onHoverOut?.(e);
      }}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={({pressed}) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: 'flex-start',
          gap: v.s3,
          borderRadius: v.radius,
          backgroundColor: k.bg ?? 'transparent',
          borderWidth: k.border ? v['border-width'] : 0,
          borderColor: k.border ?? 'transparent',
        },
        ghost
          ? {paddingVertical: size === 'md' ? 0 : v.s2, minHeight: size === 'md' ? height : 0}
          : {height, paddingHorizontal: pad},
        blocked && {opacity: v['opacity-disabled']},
        pressed && !blocked && {transform: [{scale: 0.98}]},
        focus && {outlineWidth: 2, outlineStyle: 'solid', outlineColor: c.accent, outlineOffset: 3},
        style,
      ]}
      {...rest}
    >
      {loading && <ActivityIndicator aria-hidden size="small" color={k.fg} />}
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text
          style={{
            color: k.fg,
            fontFamily: font,
            fontSize,
            fontWeight: v['weight-medium'] as 500,
            textDecorationLine: ghost ? 'underline' : 'none',
            textDecorationColor: k.line,
          }}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
});
