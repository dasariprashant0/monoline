'use client';
import {forwardRef, useId, type ComponentPropsWithoutRef, type ElementRef} from 'react';
import {Slider as RadixSlider} from 'radix-ui';
import {cx} from '../../utils/cx';

interface SliderBase
  extends Omit<
    ComponentPropsWithoutRef<typeof RadixSlider.Root>,
    'value' | 'defaultValue' | 'onValueChange' | 'aria-label' | 'aria-labelledby'
  > {
  /** A number for one thumb, or [low, high] for a range. */
  value?: number | [number, number] | undefined;
  /** The starting value when uncontrolled: a number for one thumb or `[low, high]` for a range. Default 0. */
  defaultValue?: number | [number, number] | undefined;
  /** Called with an array holding the value of each thumb while the user drags or uses the keyboard. */
  onValueChange?: ((value: number[]) => void) | undefined;
  /** Words added to the name of a range's two thumbs, for other languages. Defaults "minimum" and "maximum". */
  labels?: {minimum?: string | undefined; maximum?: string | undefined} | undefined;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the slider. For a range, each thumb gets this name followed by "minimum" or "maximum" (see `labels`). Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type SliderProps = SliderBase & Name;

const arr = (v: number | [number, number] | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);

/** One thumb or two. Arrow keys step, Home and End jump to the ends, PageUp and PageDown take larger steps. */
export const Slider = forwardRef<ElementRef<typeof RadixSlider.Root>, SliderProps>(function Slider(
  {value, defaultValue, className, labels, 'aria-label': label, 'aria-labelledby': labelledby, ...rest},
  ref,
) {
  const v = arr(value),
    d = arr(defaultValue) ?? (v ? undefined : [0]);
  const count = (v ?? d ?? [0]).length;
  const id = useId();
  return (
    <RadixSlider.Root ref={ref} value={v} defaultValue={d} className={cx('slider', className)} {...rest}>
      <RadixSlider.Track className="slider-track">
        <RadixSlider.Range className="slider-range" />
      </RadixSlider.Track>
      {Array.from({length: count}, (_, i) => {
        const word = count > 1 ? (i === 0 ? (labels?.minimum ?? 'minimum') : (labels?.maximum ?? 'maximum')) : '';
        // With aria-labelledby, a range thumb lists its own id too, so its name is the label's text and then its word.
        const own = labelledby && word ? `${id}-${i}` : undefined;
        return (
          <RadixSlider.Thumb
            key={i}
            id={own}
            className="slider-thumb"
            aria-label={labelledby ? word || undefined : word ? `${label} ${word}` : label}
            aria-labelledby={own ? `${labelledby} ${own}` : labelledby}
          />
        );
      })}
    </RadixSlider.Root>
  );
});
