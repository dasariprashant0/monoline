'use client';
import {Children, forwardRef, isValidElement, useRef, type HTMLAttributes} from 'react';
import {cx} from '../../utils/cx';
import {useIsRtl} from '../../utils/direction';
import {useReducedMotion} from '../../hooks/use-reduced-motion';

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the carousel, for example "Featured projects". Or pass `aria-labelledby` with the id of a visible heading. Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

export type CarouselProps = HTMLAttributes<HTMLDivElement> & Name;

/** Wrap each slide in a CarouselItem. Native scroll-snap does the movement. */
export const Carousel = forwardRef<HTMLDivElement, CarouselProps>(function Carousel(
  {className, children, ...rest},
  ref,
) {
  const track = useRef<HTMLDivElement>(null);
  const isRtl = useIsRtl();
  const reduced = useReducedMotion();
  const items = Children.toArray(children);
  const step = (dir: 1 | -1) => {
    const el = track.current;
    if (el)
      el.scrollBy?.({left: dir * (isRtl(el) ? -1 : 1) * el.clientWidth * 0.9, behavior: reduced ? 'auto' : 'smooth'});
  };
  return (
    <div ref={ref} role="region" aria-roledescription="carousel" className={cx('carousel', className)} {...rest}>
      <div
        ref={track}
        role="group"
        className="carousel-track"
        tabIndex={0}
        aria-label={rest['aria-label'] ? `${rest['aria-label']} slides` : 'Slides'}
      >
        {items.map((c, i) => (
          <div
            key={isValidElement(c) && c.key !== null ? c.key : i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${items.length}`}
            className="carousel-slide"
          >
            {c}
          </div>
        ))}
      </div>
      <div className="carousel-controls">
        <button type="button" className="btn btn-line btn-sm" onClick={() => step(-1)}>
          Previous<span className="sr-only"> slide</span>
        </button>
        <button type="button" className="btn btn-line btn-sm" onClick={() => step(1)}>
          Next<span className="sr-only"> slide</span>
        </button>
      </div>
    </div>
  );
});

/** One slide inside a `Carousel`. Wrap each slide's content in it. */
export const CarouselItem = ({children}: {children: React.ReactNode}) => <>{children}</>;
