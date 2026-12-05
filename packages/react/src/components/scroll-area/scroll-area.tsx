'use client';
import {
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import {cx} from '../../utils/cx';
import {setRefs} from '../../utils/overlay';
import {Slot} from '../../utils/slot';
import {useDirection} from '../direction-provider';

type Type = 'auto' | 'always' | 'scroll' | 'hover';
type Dir = 'ltr' | 'rtl';

export interface ScrollAreaViewportProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Nonce for the small `<style>` tag that hides the native scrollbars, for a Content Security Policy. */
  nonce?: string | undefined;
  /** Renders the viewport's props onto your only child element instead of a `<div>`; its children are measured. */
  asChild?: boolean | undefined;
  /** Leaves out the `display: table` box around the content that the thumb size is measured from. */
  disableImplicitContentElement?: boolean | undefined;
  /** Ignored: the ScrollArea's own children are the content. */
  children?: ReactNode | undefined;
}

export interface ScrollAreaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'dir'> {
  /** Which scrollbars to render. */
  orientation?: 'vertical' | 'horizontal' | 'both' | undefined;
  /** Passed to the focusable viewport, e.g. a name for the region. */
  viewportProps?: ScrollAreaViewportProps | undefined;
  /** When the scrollbars show: `hover` (pointer over the area, default), `scroll` (while scrolling), `auto` (whenever the content overflows) or `always`. */
  type?: Type | undefined;
  /** How long, in ms, a `hover` or `scroll` scrollbar stays after the pointer leaves or scrolling stops. Default 600. */
  scrollHideDelay?: number | undefined;
  /** Text direction; in `rtl` the vertical bar sits on the left. Defaults to the surrounding `DirectionProvider`, else `ltr`. */
  dir?: Dir | undefined;
  /** Renders the root's props onto its only child element instead of a `<div>`. */
  asChild?: boolean | undefined;
}

// Same rule Radix injects: the viewport scrolls natively, with its own scrollbars hidden in favour of the drawn ones.
const HIDE_NATIVE =
  '[data-radix-scroll-area-viewport]{scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;}[data-radix-scroll-area-viewport]::-webkit-scrollbar{display:none}';

/** Give it a height or width; content that overflows scrolls. The viewport is native scrolling (focusable, keyboard
 *  and screen reader as usual); the scrollbars are drawn on top and hidden from assistive tech. */
export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea(
  {
    orientation = 'vertical',
    viewportProps,
    type = 'hover',
    scrollHideDelay = 600,
    dir,
    asChild,
    className,
    style,
    children,
    ...rest
  },
  ref,
) {
  const direction = useDirection(dir);
  const root = useRef<HTMLDivElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const {
    nonce,
    asChild: viewportAsChild,
    disableImplicitContentElement,
    style: viewportStyle,
    children: _ignored,
    ...viewportRest
  } = viewportProps ?? {};
  const x = orientation !== 'vertical',
    y = orientation !== 'horizontal';
  const box = (kids: ReactNode) =>
    disableImplicitContentElement ? (
      kids
    ) : (
      <div ref={content} style={{minWidth: '100%', display: 'table'}}>
        {kids}
      </div>
    );
  const vpProps = {
    'data-radix-scroll-area-viewport': '',
    tabIndex: 0,
    className: 'scroll-viewport',
    ...viewportRest,
    ref: viewport,
    style: {overflowX: x ? 'scroll' : 'hidden', overflowY: y ? 'scroll' : 'hidden', ...viewportStyle} as CSSProperties,
  };
  const child = children as ReactElement<{children?: ReactNode}>;
  const bar = {type, delay: scrollHideDelay, dir: direction, root, viewport, content};
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      dir={direction}
      {...rest}
      ref={(n: HTMLDivElement | null) => setRefs(n, root, ref)}
      className={cx('scroll-area', className)}
      style={
        {
          position: 'relative',
          '--radix-scroll-area-corner-width': '0px',
          '--radix-scroll-area-corner-height': '0px',
          ...style,
        } as CSSProperties
      }
    >
      <style nonce={nonce}>{HIDE_NATIVE}</style>
      {viewportAsChild && isValidElement(child) ? (
        <Slot {...vpProps}>{cloneElement(child, undefined, box(child.props.children))}</Slot>
      ) : (
        <div {...vpProps}>{box(children)}</div>
      )}
      {y && <Scrollbar vertical {...bar} />}
      {x && <Scrollbar vertical={false} {...bar} />}
    </Comp>
  );
});

interface BarProps {
  vertical: boolean;
  type: Type;
  delay: number;
  dir: Dir;
  root: RefObject<HTMLDivElement | null>;
  viewport: RefObject<HTMLDivElement | null>;
  content: RefObject<HTMLDivElement | null>;
}

const observe = (els: (Element | null)[], fn: () => void) => {
  const ro = new ResizeObserver(fn);
  for (const el of els) if (el) ro.observe(el);
  return () => ro.disconnect();
};

/** When one bar shows, per `type` (Radix's rules): `always`; `auto` while the content overflows on this axis; `hover`
 *  while the pointer is over the area and it overflows; `scroll` from a scroll until `delay` after it stops, kept while
 *  the pointer is on the bar. */
function Scrollbar(p: BarProps) {
  const {vertical, type, delay, root, viewport, content} = p;
  const [overflow, setOverflow] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [scroll, setScroll] = useState<'hidden' | 'scrolling' | 'interacting' | 'idle'>('hidden');

  useEffect(() => {
    const v = viewport.current;
    if (!v || (type !== 'auto' && type !== 'hover')) return;
    return observe([v, content.current], () =>
      setOverflow(vertical ? v.offsetHeight < v.scrollHeight : v.offsetWidth < v.scrollWidth),
    );
  }, [type, vertical, viewport, content]);

  useEffect(() => {
    const r = root.current;
    if (!r || type !== 'hover') return;
    let timer = 0;
    const enter = () => {
      clearTimeout(timer);
      setHovered(true);
    };
    const leave = () => {
      timer = window.setTimeout(() => setHovered(false), delay);
    };
    r.addEventListener('pointerenter', enter);
    r.addEventListener('pointerleave', leave);
    return () => {
      clearTimeout(timer);
      r.removeEventListener('pointerenter', enter);
      r.removeEventListener('pointerleave', leave);
    };
  }, [type, delay, root]);

  useEffect(() => {
    const v = viewport.current;
    if (!v || type !== 'scroll') return;
    const key = vertical ? 'scrollTop' : 'scrollLeft';
    let prev = v[key],
      end = 0;
    const onScroll = () => {
      if (v[key] === prev) return;
      prev = v[key];
      setScroll((s) => (s === 'interacting' ? s : 'scrolling'));
      clearTimeout(end);
      end = window.setTimeout(() => setScroll((s) => (s === 'scrolling' ? 'idle' : s)), 100);
    };
    v.addEventListener('scroll', onScroll);
    return () => {
      clearTimeout(end);
      v.removeEventListener('scroll', onScroll);
    };
  }, [type, vertical, viewport]);

  useEffect(() => {
    if (scroll !== 'idle') return;
    const t = window.setTimeout(() => setScroll('hidden'), delay);
    return () => clearTimeout(t);
  }, [scroll, delay]);

  const shown =
    type === 'always' ||
    (type === 'auto' && overflow) ||
    (type === 'hover' && hovered && overflow) ||
    (type === 'scroll' && scroll !== 'hidden');
  return shown ? (
    <Bar
      {...p}
      onPointerEnter={() => type === 'scroll' && setScroll((s) => (s === 'hidden' ? s : 'interacting'))}
      onPointerLeave={() => type === 'scroll' && setScroll((s) => (s === 'interacting' ? 'idle' : s))}
    />
  ) : null;
}

interface Sizes {
  content: number;
  viewport: number;
  size: number;
  start: number;
  end: number;
}
const thumbSize = (s: Sizes) => Math.max((s.viewport / s.content) * (s.size - s.start - s.end), 18);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** Maps `v` from [a0, a1] onto [b0, b1] (Radix's linearScale). */
const scale = (v: number, [a0, a1]: number[], [b0, b1]: number[]) =>
  a0 === a1 || b0 === b1 ? b0! : b0! + ((v - a0!) / (a1! - a0!)) * (b1! - b0!);

/** The drawn bar: thumb sized to the visible part and moved with the scroll position; dragging the thumb or pressing
 *  the track scrolls (the thumb centre goes to the pointer), and the wheel over the bar scrolls the viewport. */
function Bar({
  vertical,
  dir,
  viewport,
  content,
  onPointerEnter,
  onPointerLeave,
}: BarProps & {onPointerEnter: () => void; onPointerLeave: () => void}) {
  const bar = useRef<HTMLDivElement | null>(null);
  const thumb = useRef<HTMLDivElement | null>(null);
  const grab = useRef(0); // where on the thumb the pointer went down; 0 means "centre it"
  const rect = useRef<DOMRect | null>(null);
  const select = useRef('');
  const [sizes, setSizes] = useState<Sizes | null>(null);
  const rtl = !vertical && dir === 'rtl';
  const ratio = sizes ? sizes.viewport / sizes.content : 0;
  const hasThumb = ratio > 0 && ratio < 1;
  const max = sizes ? sizes.content - sizes.viewport : 0;
  const range = rtl ? [-max, 0] : [0, max];

  useEffect(() => {
    const b = bar.current,
      v = viewport.current;
    if (!b || !v) return;
    return observe([b, content.current], () => {
      const cs = getComputedStyle(b);
      setSizes(
        vertical
          ? {
              content: v.scrollHeight,
              viewport: v.offsetHeight,
              size: b.clientHeight,
              start: Number.parseInt(cs.paddingTop, 10) || 0,
              end: Number.parseInt(cs.paddingBottom, 10) || 0,
            }
          : {
              content: v.scrollWidth,
              viewport: v.offsetWidth,
              size: b.clientWidth,
              start: Number.parseInt(cs.paddingLeft, 10) || 0,
              end: Number.parseInt(cs.paddingRight, 10) || 0,
            },
      );
    });
  }, [vertical, viewport, content]);

  // Thumb position follows the scroll position, and the wheel over the bar scrolls the viewport, not the page.
  useEffect(() => {
    const v = viewport.current;
    if (!v || !sizes) return;
    const place = () => {
      const t = thumb.current;
      if (!t) return;
      const free = sizes.size - sizes.start - sizes.end - thumbSize(sizes);
      const at = scale(
        clamp(vertical ? v.scrollTop : v.scrollLeft, rtl ? -max : 0, rtl ? 0 : max),
        [0, max],
        [0, free],
      );
      t.style.transform = vertical ? `translate3d(0, ${at}px, 0)` : `translate3d(${at}px, 0, 0)`;
    };
    const wheel = (e: WheelEvent) => {
      if (!bar.current?.contains(e.target as Node)) return;
      const to = (vertical ? v.scrollTop : v.scrollLeft) + (vertical ? e.deltaY : e.deltaX);
      if (vertical) v.scrollTop = to;
      else v.scrollLeft = to;
      if (to > 0 && to < max) e.preventDefault();
    };
    place();
    v.addEventListener('scroll', place);
    document.addEventListener('wheel', wheel, {passive: false});
    return () => {
      v.removeEventListener('scroll', place);
      document.removeEventListener('wheel', wheel);
    };
  }, [sizes, vertical, max, rtl, viewport]);

  const drag = (e: PointerEvent) => {
    const v = viewport.current,
      r = rect.current;
    if (!v || !r || !sizes) return;
    const size = thumbSize(sizes),
      off = grab.current || size / 2;
    const at = scale(
      vertical ? e.clientY - r.top : e.clientX - r.left,
      [sizes.start + off, sizes.size - sizes.end - (size - off)],
      range,
    );
    if (vertical) v.scrollTop = at;
    else v.scrollLeft = at;
  };
  const thumbVar = vertical ? '--radix-scroll-area-thumb-height' : '--radix-scroll-area-thumb-width';
  return (
    <div
      ref={bar}
      className="scroll-bar"
      data-state="visible"
      data-orientation={vertical ? 'vertical' : 'horizontal'}
      style={
        {
          position: 'absolute',
          ...(vertical
            ? {
                top: 0,
                right: dir === 'ltr' ? 0 : undefined,
                left: dir === 'rtl' ? 0 : undefined,
                bottom: 'var(--radix-scroll-area-corner-height)',
              }
            : {
                bottom: 0,
                left: dir === 'rtl' ? 'var(--radix-scroll-area-corner-width)' : 0,
                right: dir === 'ltr' ? 'var(--radix-scroll-area-corner-width)' : 0,
              }),
          [thumbVar]: sizes ? `${thumbSize(sizes)}px` : undefined,
        } as CSSProperties
      }
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        (e.target as Element).setPointerCapture(e.pointerId);
        rect.current = bar.current!.getBoundingClientRect();
        select.current = document.body.style.webkitUserSelect;
        document.body.style.webkitUserSelect = 'none';
        if (viewport.current) viewport.current.style.scrollBehavior = 'auto';
        drag(e);
      }}
      onPointerMove={drag}
      onPointerUp={(e) => {
        const t = e.target as Element;
        if (t.hasPointerCapture(e.pointerId)) t.releasePointerCapture(e.pointerId);
        document.body.style.webkitUserSelect = select.current;
        if (viewport.current) viewport.current.style.scrollBehavior = '';
        rect.current = null;
      }}
    >
      {hasThumb && (
        <div
          ref={thumb}
          className="scroll-thumb"
          data-state="visible"
          style={{width: 'var(--radix-scroll-area-thumb-width)', height: 'var(--radix-scroll-area-thumb-height)'}}
          onPointerDownCapture={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            grab.current = vertical ? e.clientY - r.top : e.clientX - r.left;
          }}
          onPointerUp={() => {
            grab.current = 0;
          }}
        />
      )}
    </div>
  );
}
