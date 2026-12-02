import {Children, forwardRef, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';

interface AvatarGroupBase extends HTMLAttributes<HTMLDivElement> {
  /** Show at most this many avatars, then "+N". */
  max?: number | undefined;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the group, for example "Project members". Or pass `aria-labelledby` with the id of a visible heading. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type AvatarGroupProps = AvatarGroupBase & Name;

/** A row of overlapping Avatars. */
export const AvatarGroup = forwardRef<HTMLDivElement, AvatarGroupProps>(function AvatarGroup(
  {max = 4, className, children, ...rest},
  ref,
) {
  const items = Children.toArray(children);
  const shown = items.slice(0, max);
  const extra = items.length - shown.length;
  return (
    <div ref={ref} role="group" className={cx('avatar-group', className)} {...rest}>
      {shown}
      {extra > 0 && <span className="avatar avatar-line">+{extra}</span>}
    </div>
  );
});
