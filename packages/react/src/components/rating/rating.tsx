'use client';
import {forwardRef, useId, useState, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';

interface RatingBase extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The current score (0 to `max`) when controlled. Pair with `onValueChange`. */
  value?: number | undefined;
  /** The initial score when uncontrolled. Default 0. */
  defaultValue?: number | undefined;
  /** Called with the new score (1 to `max`, or 0 when `clearable` and the chosen star is clicked again) when the user picks a star. */
  onValueChange?: ((value: number) => void) | undefined;
  /** Number of stars. Default 5. */
  max?: number | undefined;
  /** Shows the score without letting anyone change it. */
  readOnly?: boolean | undefined;
  /** Name of the underlying radio inputs, so the score submits with a native form. A unique name is generated if omitted. */
  name?: string | undefined;
  /** Lets a click on the chosen star clear the score back to 0. Default false. */
  clearable?: boolean | undefined;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the control, for example "Rate this article". Or pass `aria-labelledby` with the id of a visible heading. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type RatingProps = RatingBase & Name;

const Star = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" width="1em" height="1em">
    <path
      d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.3 7.8l6.1-.7z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinejoin="miter"
    />
  </svg>
);

/** Star rating. Controlled with `value` + `onValueChange`, or uncontrolled with `defaultValue`. */
export const Rating = forwardRef<HTMLDivElement, RatingProps>(function Rating(
  {
    value,
    defaultValue = 0,
    onValueChange,
    max: maxProp = 5,
    readOnly,
    name,
    clearable = false,
    className,
    'aria-label': label,
    ...rest
  },
  ref,
) {
  const auto = useId();
  const max = Number.isFinite(maxProp) ? Math.max(0, Math.floor(maxProp)) : 5;
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const set = (n: number) => {
    if (value === undefined) setInner(n);
    onValueChange?.(n);
  };
  if (readOnly) {
    return (
      <div
        ref={ref}
        role="img"
        className={cx('rating', className)}
        {...rest}
        aria-label={label ? `${label}: ${current} out of ${max}` : `${current} out of ${max}`}
      >
        {Array.from({length: max}, (_, i) => (
          <span key={i} className="rating-star" data-on={i < current || undefined}>
            <Star />
          </span>
        ))}
      </div>
    );
  }
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={cx('rating', className)} {...rest}>
      {Array.from({length: max}, (_, i) => (
        <label key={i} className="rating-star" data-on={i < current || undefined}>
          <input
            type="radio"
            className="sr-only"
            name={name ?? auto}
            value={i + 1}
            checked={current === i + 1}
            onChange={() => set(i + 1)}
            onClick={clearable && current === i + 1 ? () => set(0) : undefined}
            aria-label={`${i + 1} of ${max}`}
          />
          <Star />
        </label>
      ))}
    </div>
  );
});
