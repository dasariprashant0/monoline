'use client';
import {forwardRef, type ButtonHTMLAttributes} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {chain} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';

/** Props of Toggle: `pressed`, `defaultPressed`, `onPressedChange`. */
export interface ToggleProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Pressed or not, when you control it. Pair with `onPressedChange`. */
  pressed?: boolean | undefined;
  /** Starting state when uncontrolled. Default false. */
  defaultPressed?: boolean | undefined;
  /** Called with the new state when the user presses the toggle. */
  onPressedChange?: ((pressed: boolean) => void) | undefined;
  /** Renders the toggle's props onto its only child instead of a `button`. */
  asChild?: boolean | undefined;
}

/** A two-state button (pressed or not), for things like Bold. Use a Switch for a setting. A native `<button aria-pressed>`: Space and Enter toggle it. */
export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(function Toggle(
  {className, pressed: pressedProp, defaultPressed = false, onPressedChange, asChild, onClick, ...rest},
  ref,
) {
  const [pressed, setPressed] = useControllableState({
    value: pressedProp,
    defaultValue: defaultPressed,
    onChange: onPressedChange,
  });
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type="button"
      aria-pressed={pressed}
      data-state={pressed ? 'on' : 'off'}
      data-disabled={rest.disabled ? '' : undefined}
      {...rest}
      ref={ref}
      className={cx('toggle', className)}
      onClick={chain(onClick, () => {
        if (!rest.disabled) setPressed(!pressed);
      })}
    />
  );
});
