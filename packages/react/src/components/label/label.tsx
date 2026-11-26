import {forwardRef, type LabelHTMLAttributes} from 'react';
import {cx} from '../../utils/cx';
import {Slot} from '../../utils/slot';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Adds a required marker. Pair with `required` on the control. */
  required?: boolean | undefined;
  /** Renders the label's props onto its only child element instead of a `<label>`. */
  asChild?: boolean | undefined;
}

/**
 * A `<label>` styled as a Monoline label. Clicking it focuses the control it points to with `htmlFor`.
 * A double click on its text does not select the text (as in Radix), unless the press lands on a form control inside it.
 */
export const Label = forwardRef<HTMLLabelElement, LabelProps>(function Label(
  {className, required, asChild, onMouseDown, ...rest},
  ref,
) {
  const Comp = asChild ? Slot : 'label';
  return (
    <Comp
      ref={ref}
      className={cx('label', required && 'field-required', className)}
      {...rest}
      onMouseDown={(e) => {
        // Radix skips the caller's handler too when the press is on a control inside the label.
        if ((e.target as HTMLElement).closest('button, input, select, textarea')) return;
        onMouseDown?.(e as Parameters<NonNullable<typeof onMouseDown>>[0]);
        if (!e.defaultPrevented && e.detail > 1) e.preventDefault();
      }}
    />
  );
});
