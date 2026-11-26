'use client';
import {forwardRef, type HTMLAttributes, type ReactNode} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {useRovingFocus} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';
import {useDirection} from '../direction-provider';

export interface SegmentedOption {
  value: string;
  label: ReactNode;
  disabled?: boolean | undefined;
}

export interface SegmentedControlProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'children' | 'dir'> {
  /** The segments to show, each with a `value`, a `label` and an optional `disabled`. */
  options: SegmentedOption[];
  /** The selected segment's `value` when controlled. Pair with `onValueChange`. */
  value?: string | undefined;
  /** The segment selected at first when uncontrolled. Defaults to the first option. */
  defaultValue?: string | undefined;
  /** Called with the new segment's `value` when the user picks a different one. */
  onValueChange?: ((value: string) => void) | undefined;
  /** Names the control, for example "View". */
  'aria-label': string;
  /** Disables every segment. Default false. */
  disabled?: boolean | undefined;
  /** Arrow keys move between segments and the control is one Tab stop. False makes every segment its own Tab stop. Default true. */
  rovingFocus?: boolean | undefined;
  /** Arrow past the last segment wraps to the first, and back. Default true. */
  loop?: boolean | undefined;
  /** `horizontal` takes Left/Right arrows, `vertical` Up/Down; unset takes both. */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Renders the control's props onto its only child instead of a `div`. Kept from the Radix version; you rarely want it. */
  asChild?: boolean | undefined;
}

/** A single choice among a few options. Unlike ToggleGroup it can never be empty. A `radiogroup` of `radio` buttons: one Tab stop; arrow keys, Home and End move focus; Space and Enter select. */
export const SegmentedControl = forwardRef<HTMLDivElement, SegmentedControlProps>(function SegmentedControl(
  {
    options,
    value,
    defaultValue,
    onValueChange,
    disabled = false,
    rovingFocus = true,
    loop,
    orientation,
    asChild,
    className,
    ...rest
  },
  ref,
) {
  const dir = useDirection();
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: defaultValue ?? options[0]?.value ?? '',
    onChange: onValueChange,
  });
  const roving = useRovingFocus({orientation, dir, loop, enabled: rovingFocus}, ref, rest);
  const o = rovingFocus ? orientation : undefined;
  // The Tab stop before hydration: the selected segment, else the first enabled one; useRovingFocus owns it after mount.
  const live = options.filter((opt) => !disabled && !opt.disabled);
  const stop = (live.find((opt) => opt.value === current) ?? live[0])?.value;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp role="radiogroup" dir={dir} data-orientation={o} {...rest} {...roving} className={cx('segmented', className)}>
      {options.map((opt) => {
        const on = opt.value === current;
        const off = disabled || opt.disabled;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-state={on ? 'on' : 'off'}
            data-disabled={off ? '' : undefined}
            data-orientation={o}
            data-roving-item={rovingFocus ? '' : undefined}
            tabIndex={rovingFocus ? (opt.value === stop ? 0 : -1) : undefined}
            disabled={off}
            className="segment"
            onClick={() => setCurrent(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </Comp>
  );
});
