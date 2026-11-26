'use client';
import {
  createContext,
  forwardRef,
  useContext,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {setRefs} from '../../utils/overlay';
import {Slot} from '../../utils/slot';
import {useUntilFound} from '../../utils/until-found';
import {useIsoLayoutEffect} from '../../utils/use-iso-layout-effect';

interface Ctx {
  open: boolean;
  disabled: boolean | undefined;
  contentId: string;
  toggle: () => void;
}
const Context = createContext<Ctx | null>(null);
const useCtx = (part: string) => {
  const c = useContext(Context);
  if (!c) throw new Error(`Monoline: ${part} must be rendered inside a Collapsible.`);
  return c;
};
const stateOf = (open: boolean) => (open ? 'open' : 'closed');

export interface CollapsibleProps extends HTMLAttributes<HTMLDivElement> {
  /** Whether the region is open, when you control it. */
  open?: boolean | undefined;
  /** Whether the region starts open when uncontrolled. Default false. */
  defaultOpen?: boolean | undefined;
  /** Called with the new open state when the trigger is pressed. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Disables the trigger. Default false. */
  disabled?: boolean | undefined;
  /** Renders the root's props onto its only child element instead of a `<div>`. */
  asChild?: boolean | undefined;
}

/** A single open-and-close region. Holds the open state (`open`, `defaultOpen`, `onOpenChange`); put a `CollapsibleTrigger` and `CollapsibleContent` inside. */
export const Collapsible = forwardRef<HTMLDivElement, CollapsibleProps>(function Collapsible(
  {open: openProp, defaultOpen = false, onOpenChange, disabled, asChild, ...rest},
  ref,
) {
  const [open, setOpen] = useControllableState({value: openProp, defaultValue: defaultOpen, onChange: onOpenChange});
  const contentId = useId();
  const Comp = asChild ? Slot : 'div';
  return (
    <Context.Provider value={{open, disabled, contentId, toggle: () => setOpen(!open)}}>
      <Comp data-state={stateOf(open)} data-disabled={disabled ? '' : undefined} {...rest} ref={ref} />
    </Context.Provider>
  );
});

export interface CollapsibleTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Renders the trigger's props onto its only child element instead of a `<button>`. */
  asChild?: boolean | undefined;
}

/** The button that toggles the region; use `asChild` to render your own element. */
export const CollapsibleTrigger = forwardRef<HTMLButtonElement, CollapsibleTriggerProps>(function CollapsibleTrigger(
  {asChild, onClick, ...rest},
  ref,
) {
  const c = useCtx('CollapsibleTrigger');
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type="button"
      aria-controls={c.open ? c.contentId : undefined}
      aria-expanded={c.open}
      data-state={stateOf(c.open)}
      data-disabled={c.disabled ? '' : undefined}
      disabled={c.disabled}
      {...rest}
      ref={ref}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        onClick?.(e);
        if (!e.defaultPrevented) c.toggle();
      }}
    />
  );
});

export interface CollapsibleContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Keeps the content mounted (and shown) while closed, for animation libraries that hide it themselves. */
  forceMount?: true | undefined;
  /** Renders the content's props onto its only child element instead of a `<div>`. */
  asChild?: boolean | undefined;
}

/** The panel shared by `CollapsibleContent` and `AccordionContent`: no class of its own. Not exported from the package. */
export const CollapsiblePanel = forwardRef<HTMLDivElement, CollapsibleContentProps>(function CollapsiblePanel(
  {forceMount, asChild, ...rest},
  ref,
) {
  const c = useCtx('CollapsibleContent');
  const found = useUntilFound();
  const el = useRef<HTMLDivElement | null>(null);
  const first = useRef(true);
  const was = useRef<[string, string] | null>(null);
  // Size of the open panel for height animations, under Radix's names so existing CSS keeps working. Transitions and
  // animations are paused while measuring, and stay paused on first mount so an initially open panel does not animate in.
  useIsoLayoutEffect(() => {
    const n = el.current;
    if (n && c.open) {
      const s = n.style;
      was.current ??= [s.transitionDuration, s.animationName];
      s.transitionDuration = '0s';
      s.animationName = 'none';
      n.hidden = false; // `useUntilFound` would unhide it a moment later; measure the open size now
      const r = n.getBoundingClientRect();
      if (r.height) s.setProperty('--radix-collapsible-content-height', `${r.height}px`);
      if (r.width) s.setProperty('--radix-collapsible-content-width', `${r.width}px`);
      if (!first.current) [s.transitionDuration, s.animationName] = was.current;
    }
    first.current = false;
  }, [c.open]);
  if (!c.open && !forceMount && !found.forceMount) return null;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      data-state={stateOf(c.open)}
      data-disabled={c.disabled ? '' : undefined}
      id={c.contentId}
      {...rest}
      ref={(n: HTMLDivElement | null) => setRefs(n, el, found.ref, ref)}
    />
  );
});

/** The region that is shown or hidden. Closed content is found by the browser's Find in page where `hidden="until-found"` is supported. */
export const CollapsibleContent = forwardRef<HTMLDivElement, CollapsibleContentProps>(function CollapsibleContent(
  {className, ...rest},
  ref,
) {
  return <CollapsiblePanel ref={ref} className={cx('collapsible-content', className)} {...rest} />;
});
