import {forwardRef, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';
import {Slot} from '../../utils/slot';

/** Props of Separator: `orientation` and `decorative`. */
export interface SeparatorProps extends HTMLAttributes<HTMLDivElement> {
  /** `horizontal` (default) or `vertical`. Sets `data-orientation`, and `aria-orientation` when vertical and not decorative. */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Hides the rule from assistive tech (`role="none"`). Default true; pass false when it really divides content. */
  decorative?: boolean | undefined;
  /** Renders your child element (an `<hr>`, say) with the separator's props. */
  asChild?: boolean | undefined;
}

/** A thin rule. Decorative by default (hidden from assistive tech); pass `decorative={false}` when it really divides content. */
export const Separator = forwardRef<HTMLDivElement, SeparatorProps>(function Separator(
  {className, orientation: o, decorative = true, asChild, ...rest},
  ref,
) {
  const orientation = o === 'vertical' ? o : 'horizontal';
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      data-orientation={orientation}
      role={decorative ? 'none' : 'separator'}
      aria-orientation={decorative || orientation === 'horizontal' ? undefined : orientation}
      className={cx('separator', className)}
      {...rest}
      ref={ref}
    />
  );
});
