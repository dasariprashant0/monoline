import {forwardRef, type ComponentRef, useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  type PressableProps,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import {useReducedMotion, useTheme} from './theme';

interface SwitchBase extends Omit<PressableProps, 'children' | 'style' | 'disabled' | 'role' | 'aria-label'> {
  /** On or off, when you control it. Pair with `onCheckedChange`. */
  checked?: boolean | undefined;
  /** Starting state when uncontrolled. Default false. */
  defaultChecked?: boolean | undefined;
  /** Called with the new state when the user toggles the switch. */
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  /** Dims the switch and ignores presses. */
  disabled?: boolean | undefined;
  style?: StyleProp<ViewStyle> | undefined;
}

/** A visible label names the switch; without one, `aria-label` is required (there is no `<label>` to wrap it). */
type SwitchName =
  | {/** Visible label, also the accessible name. */ label: string; 'aria-label'?: string | undefined}
  | {label?: undefined; 'aria-label': string};

export type SwitchProps = SwitchBase & SwitchName;

// spike: copied from packages/react/src/hooks/use-controllable-state (the value/defaultValue/onChange triple, shortened).
function useControllable(value: boolean | undefined, initial: boolean, onChange?: (v: boolean) => void) {
  const [own, setOwn] = useState(initial);
  const current = value ?? own;
  return [
    current,
    (next: boolean) => {
      if (value === undefined) setOwn(next);
      onChange?.(next);
    },
  ] as const;
}

// The track is drawn at the web size (36 × 20); hitSlop grows the touch target to 48 × 48 (Material; iOS asks for 44).
const TRACK = {width: 36, height: 20};
const TARGET = 48;
const slop = {vertical: (TARGET - TRACK.height) / 2, horizontal: (TARGET - TRACK.width) / 2};

/**
 * An on/off setting that applies at once: a Pressable with `role="switch"` and `aria-checked`, drawn square like the web.
 * @example <Switch label="Autosave" defaultChecked onCheckedChange={setAutosave} />
 */
export const Switch = forwardRef<ComponentRef<typeof View>, SwitchProps>(function Switch(
  {
    checked: checkedProp,
    defaultChecked = false,
    onCheckedChange,
    disabled = false,
    label,
    'aria-label': name,
    style,
    onPress,
    ...rest
  },
  ref,
) {
  const {colors: c, values: v, font} = useTheme();
  const reduced = useReducedMotion();
  const [checked, setChecked] = useControllable(checkedProp, defaultChecked, onCheckedChange);
  const x = useRef(new Animated.Value(checked ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, {
      toValue: checked ? 1 : 0,
      duration: reduced ? 0 : v.base,
      easing: Easing.bezier(...(v.ease as [number, number, number, number])),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [checked, reduced, x, v.base, v.ease]);
  const [focus, setFocus] = useState(false);

  return (
    <Pressable
      ref={ref}
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={name ?? label}
      disabled={disabled}
      hitSlop={{top: slop.vertical, bottom: slop.vertical, left: slop.horizontal, right: slop.horizontal}}
      onPress={(e) => {
        onPress?.(e);
        setChecked(!checked);
      }}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={[
        {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: v.s3},
        disabled && {opacity: v['opacity-disabled']},
        style,
      ]}
      {...rest}
    >
      <View
        style={[
          {
            ...TRACK,
            justifyContent: 'center',
            borderWidth: v['border-width'],
            borderColor: c.foreground,
            borderRadius: v.radius,
            backgroundColor: checked ? c.foreground : 'transparent',
          },
          focus && {outlineWidth: 2, outlineStyle: 'solid', outlineColor: c.accent, outlineOffset: 3},
        ]}
      >
        <Animated.View
          style={{
            width: 12,
            height: 12,
            backgroundColor: checked ? c.background : c.foreground,
            transform: [{translateX: x.interpolate({inputRange: [0, 1], outputRange: [3, 19]})}],
          }}
        />
      </View>
      {label !== undefined && (
        <Text style={{color: c.foreground, fontFamily: font, fontSize: v['text-base']}}>{label}</Text>
      )}
    </Pressable>
  );
});
