import {forwardRef, type HTMLAttributes} from 'react';
import {Slot} from '../../utils/slot';

export interface AspectRatioProps extends HTMLAttributes<HTMLDivElement> {
  /** Width divided by height, for example `16 / 9`. Default 1 (a square). */
  ratio?: number | undefined;
  /** Renders your child element as the content box instead of a div. */
  asChild?: boolean | undefined;
}

/** Keeps its content at a fixed width-to-height ratio: `<AspectRatio ratio={16 / 9}>`. A full-width wrapper sized
 *  with padding, and the content box (which gets the ref and your props) filling it, as Radix rendered it. */
export const AspectRatio = forwardRef<HTMLDivElement, AspectRatioProps>(function AspectRatio(
  {ratio = 1, style, asChild, ...rest},
  ref,
) {
  const Comp = asChild ? Slot : 'div';
  return (
    <div
      style={{position: 'relative', width: '100%', paddingBottom: `${100 / ratio}%`}}
      data-radix-aspect-ratio-wrapper=""
    >
      <Comp {...rest} ref={ref} style={{...style, position: 'absolute', top: 0, right: 0, bottom: 0, left: 0}} />
    </div>
  );
});
