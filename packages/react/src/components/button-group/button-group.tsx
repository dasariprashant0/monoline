import {forwardRef, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the group for assistive tech, for example "Text alignment". Or pass `aria-labelledby` with the id of a visible heading. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type ButtonGroupProps = HTMLAttributes<HTMLDivElement> & Name;

/** Buttons that act on the same thing, sharing borders. */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup(
  {className, ...rest},
  ref,
) {
  return <div ref={ref} role="group" className={cx('btn-group', className)} {...rest} />;
});
