import {forwardRef, type ComponentRef, useState} from 'react';
import {TextInput, type StyleProp, type TextInputProps, type TextStyle} from 'react-native';
import type {Size} from './contracts';
import {useTheme} from './theme';

interface InputBase
  extends Omit<TextInputProps, 'style' | 'editable' | 'onChangeText' | 'aria-label' | 'accessibilityLabel'> {
  /** `md` (default), `sm` for dense layouts or `lg` for prominent forms. Heights match Button at each size. */
  size?: Size | undefined;
  /**
   * Draws the danger border and sets `aria-invalid`. react-native-web renders it on the `<input>`; React Native's
   * own accessibility API has no invalid state, so on a device pair it with an error message (ADR 0023).
   */
  invalid?: boolean | undefined;
  /** Dims the input and makes it read-only. */
  disabled?: boolean | undefined;
  /** Called with the new text on every change. The web Input's `onChange` has no React Native equivalent. */
  onValueChange?: ((value: string) => void) | undefined;
  style?: StyleProp<TextStyle> | undefined;
}

/** React Native has no `<label for>`: the name has to be on the input itself, so the type requires it. */
export type InputProps = InputBase & {'aria-label': string};

/**
 * A TextInput with Monoline's field look. `value` controls it; `defaultValue` starts it uncontrolled.
 * @example <Input aria-label="Email" defaultValue="" onValueChange={setEmail} />
 */
export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input(
  {size = 'md', invalid = false, disabled = false, onValueChange, style, onFocus, onBlur, ...rest},
  ref,
) {
  const {colors: c, values: v, font} = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      ref={ref}
      editable={!disabled}
      aria-disabled={disabled}
      // spike: not in React Native's TextInput types (0.89), so it goes in as a spread.
      {...(invalid ? {'aria-invalid': true} : {})}
      onChangeText={onValueChange}
      placeholderTextColor={c.muted}
      onFocus={(e) => {
        setFocus(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        onBlur?.(e);
      }}
      style={[
        {
          height: {sm: v['control-sm'], md: v['control-md'], lg: v['control-lg']}[size],
          // spike: the web uses 10px and 18px for sm and lg, which are not tokens.
          paddingHorizontal: {sm: v.s3, md: v.s4, lg: v.s4}[size],
          borderWidth: v['border-width'],
          borderRadius: v.radius,
          borderColor: invalid ? c.danger : c.foreground,
          backgroundColor: 'transparent',
          color: c.foreground,
          fontFamily: font,
          fontSize: size === 'sm' ? v['text-sm'] : v['text-base'],
        },
        disabled && {opacity: v['opacity-disabled']},
        focus && {outlineWidth: 2, outlineStyle: 'solid', outlineColor: c.accent, outlineOffset: 0},
        style,
      ]}
      {...rest}
    />
  );
});
