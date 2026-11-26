import {forwardRef, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';
import {Slot} from '../../utils/slot';

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Accessible name. Required: a progress bar without one is meaningless to assistive tech. */
  'aria-label': string;
  /** How far along, from 0 to `max`. Null or omitted means indeterminate; a value outside 0 to `max` is treated as null and logs an error. */
  value?: number | null | undefined;
  /** The value that means done. Default 100; zero, negative or NaN falls back to 100 and logs an error. */
  max?: number | undefined;
  /** Words the value for screen readers (`aria-valuetext`). Default: the rounded percentage, `"62%"`. */
  getValueLabel?: ((value: number, max: number) => string) | undefined;
  /** Renders your child element as the bar. Kept from the Radix version; you rarely want it. */
  asChild?: boolean | undefined;
}

const ok = (n: unknown): n is number => typeof n === 'number' && !Number.isNaN(n);
const state = (value: number | null, max: number) =>
  value == null ? 'indeterminate' : value === max ? 'complete' : 'loading';

/** Determinate with a `value` (0 to `max`), indeterminate when `value` is null or omitted. */
export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  {
    value: v = null,
    max: m = 100,
    getValueLabel = (n, of) => `${Math.round((n / of) * 100)}%`,
    asChild,
    className,
    ...rest
  },
  ref,
) {
  // Same validation and messages as Radix Progress.
  const max = ok(m) && m > 0 ? m : 100;
  if ((m || m === 0) && max !== m)
    console.error(
      `Invalid prop \`max\` of value \`${m}\` supplied to \`Progress\`. Only numbers greater than 0 are valid max values. Defaulting to \`100\`.`,
    );
  const value = ok(v) && v >= 0 && v <= max ? v : null;
  if (v != null && value == null)
    console.error(
      `Invalid prop \`value\` of value \`${v}\` supplied to \`Progress\`. The \`value\` prop must be:\n  - a positive number\n  - less than the value passed to \`max\` (or 100 if no \`max\` prop is set)\n  - \`null\` or \`undefined\` if the progress is indeterminate.\n\nDefaulting to \`null\`.`,
    );
  // The fill uses the caller's value clamped, as before, so an out-of-range value still draws.
  const pct = v == null || !(m > 0) ? 0 : Math.min(100, Math.max(0, (v / m) * 100));
  const data = {'data-state': state(value, max), 'data-value': value ?? undefined, 'data-max': max};
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value ?? undefined}
      aria-valuetext={value == null ? undefined : getValueLabel(value, max)}
      {...data}
      className={cx('progress-bar', className)}
      {...rest}
      ref={ref}
    >
      <div {...data} className="progress-fill" style={v == null ? undefined : {width: `${pct}%`}} />
    </Comp>
  );
});
