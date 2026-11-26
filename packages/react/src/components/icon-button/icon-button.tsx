import {forwardRef} from 'react';
import {Button, type ButtonProps} from '../button';
import {cx} from '../../utils/cx';

interface IconButtonBase extends Omit<ButtonProps, 'aria-label' | 'children'> {
  /** An inline SVG with `currentColor` and `aria-hidden`. */
  children: React.ReactNode;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** What the button does, because there is no visible text. Or pass `aria-labelledby` with the id of a visible heading. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type IconButtonProps = IconButtonBase & Name;

/** A square button for one icon. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {className, ...rest},
  ref,
) {
  return <Button ref={ref} variant="line" className={cx('btn-icon', className)} {...rest} />;
});
