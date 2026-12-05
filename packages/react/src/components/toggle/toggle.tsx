'use client';
import {forwardRef, type ButtonHTMLAttributes, type ReactNode} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {chain} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';

/** Toggle's props apart from its children and name. */
export interface ToggleBaseProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label' | 'aria-labelledby'> {
  /** Pressed or not, when you control it. Pair with `onPressedChange`. */
  pressed?: boolean | undefined;
  /** Starting state when uncontrolled. Default false. */
  defaultPressed?: boolean | undefined;
  /** Called with the new state when the user presses the toggle. */
  onPressedChange?: ((pressed: boolean) => void) | undefined;
  /** Renders the toggle's props onto its only child instead of a `button`. */
  asChild?: boolean | undefined;
}

/** Text children name the toggle. Any other children (an icon) need `aria-label` or `aria-labelledby`: the type fails without a name (ADR 0019). */
export type ToggleLabel =
  | {
      /** The toggle's visible text, which is also its name. */
      children: string | number;
      /** Replaces the visible text as the name. Rarely needed. */
      'aria-label'?: string | undefined;
      /** The id of the element that names it. */
      'aria-labelledby'?: string | undefined;
    }
  | {
      /** An inline SVG with `currentColor` and `aria-hidden`, or other content without plain text. */
      children?: ReactNode;
      /** What the toggle does, because there is no visible text. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. */
      'aria-labelledby'?: string | undefined;
    }
  | {children?: ReactNode; 'aria-label'?: string | undefined; 'aria-labelledby': string}
  | {
      /** With `asChild`, the child element brings its own content and name. */
      asChild: true;
      children: ReactNode;
      'aria-label'?: string | undefined;
      'aria-labelledby'?: string | undefined;
    };

/** Props of Toggle: `pressed`, `defaultPressed`, `onPressedChange`. */
export type ToggleProps = ToggleBaseProps & ToggleLabel;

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
