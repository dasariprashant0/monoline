'use client';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useId,
  useRef,
  type Context as ReactContext,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {setRefs} from '../../utils/overlay';
import {Slot} from '../../utils/slot';
import {useDirection} from '../direction-provider';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  type CollapsibleContentProps,
  type CollapsibleProps,
  type CollapsibleTriggerProps,
} from '../collapsible/collapsible';

type Orientation = 'horizontal' | 'vertical';
interface Ctx {
  value: string[];
  set: (item: string, open: boolean) => void;
  collapsible: boolean;
  disabled: boolean | undefined;
  orientation: Orientation;
}
const Context = createContext<Ctx | null>(null);
const ItemContext = createContext<{open: boolean; disabled: boolean | undefined; triggerId: string} | null>(null);
const use = <T,>(c: ReactContext<T | null>, part: string) => {
  const v = useContext(c);
  if (!v) throw new Error(`Monoline: ${part} must be rendered inside an Accordion${c === Context ? '' : 'Item'}.`);
  return v;
};
const roots = new WeakSet<Element>();

interface AccordionBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'dir'> {
  /** Disables every item. Default false. */
  disabled?: boolean | undefined;
  /** `vertical` moves between triggers with Up/Down, `horizontal` with Left/Right. Default `vertical`. */
  orientation?: Orientation | undefined;
  /** Text direction for Left/Right in a horizontal accordion; defaults to the surrounding `DirectionProvider`, else `ltr`. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** Renders the root's props onto its only child element instead of a `<div>`. */
  asChild?: boolean | undefined;
}

export interface AccordionSingleProps extends AccordionBaseProps {
  /** `single`: at most one item is open; opening one closes the other. */
  type: 'single';
  /** The open item's value, when you control it; an empty string means none. */
  value?: string | undefined;
  /** The item open at first when uncontrolled. */
  defaultValue?: string | undefined;
  /** Called with the value of the item that opens, or an empty string when the open item closes. */
  onValueChange?: ((value: string) => void) | undefined;
  /** Lets the open item close, leaving none open. Default false. */
  collapsible?: boolean | undefined;
}

export interface AccordionMultipleProps extends AccordionBaseProps {
  /** `multiple`: any number of items can be open. */
  type: 'multiple';
  /** The open items' values, when you control them. */
  value?: string[] | undefined;
  /** The items open at first when uncontrolled. */
  defaultValue?: string[] | undefined;
  /** Called with the values of every open item after one opens or closes. */
  onValueChange?: ((value: string[]) => void) | undefined;
}

/** Props of Accordion: `type` is `single` (with optional `collapsible`) or `multiple`, and the value types follow it. */
export type AccordionProps = AccordionSingleProps | AccordionMultipleProps;

const KEYS = ['Home', 'End', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'];

/** `type="single"` (optionally `collapsible`) or `type="multiple"`. Up/Down (Left/Right when horizontal), Home and End move between triggers; each trigger stays a Tab stop. */
export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(function Accordion(props, ref) {
  const {
    type,
    value: valueProp,
    defaultValue,
    onValueChange,
    collapsible: collapsibleProp,
    disabled,
    orientation = 'vertical',
    dir,
    asChild,
    onKeyDown,
    ...rest
  } = props as AccordionBaseProps & {
    type: 'single' | 'multiple';
    value?: string | string[] | undefined;
    defaultValue?: string | string[] | undefined;
    onValueChange?: ((value: never) => void) | undefined;
    collapsible?: boolean | undefined;
  };
  const multiple = type === 'multiple';
  const list = (v: string | string[] | undefined) =>
    v === undefined ? undefined : Array.isArray(v) ? v : v ? [v] : [];
  const [value, setValue] = useControllableState<string[]>({
    value: list(valueProp),
    defaultValue: list(defaultValue) ?? [],
    onChange: (next) =>
      (onValueChange as ((v: string | string[]) => void) | undefined)?.(multiple ? next : (next[0] ?? '')),
  });
  const collapsible = multiple || Boolean(collapsibleProp);
  const set = (item: string, open: boolean) => {
    if (open) setValue(multiple ? [...value, item] : [item]);
    else if (collapsible) setValue(value.filter((v) => v !== item));
  };
  const ltr = useDirection(dir) !== 'rtl';
  const root = useRef<HTMLDivElement | null>(null);
  const merged = useCallback(
    (n: HTMLDivElement | null) => {
      root.current = n;
      if (n) roots.add(n);
      setRefs(n, ref);
    },
    [ref],
  );
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !KEYS.includes(e.key)) return;
    // This accordion's enabled triggers, not those of an accordion nested in a panel.
    const owner = (el: Element) => {
      let p = el.parentElement;
      while (p && !roots.has(p)) p = p.parentElement;
      return p;
    };
    const triggers = [...(root.current?.querySelectorAll<HTMLButtonElement>('.acc-trigger') ?? [])].filter(
      (t) => owner(t) === root.current && !t.disabled,
    );
    const at = triggers.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const n = triggers.length;
    const step =
      orientation === 'vertical'
        ? {ArrowDown: 1, ArrowUp: -1}[e.key]
        : {ArrowRight: ltr ? 1 : -1, ArrowLeft: ltr ? -1 : 1}[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : at + (step ?? 0);
    triggers[(to + n) % n]?.focus();
  };
  const Comp = asChild ? Slot : 'div';
  return (
    <Context.Provider value={{value, set, collapsible, disabled, orientation}}>
      <Comp {...rest} data-orientation={orientation} ref={merged} onKeyDown={disabled ? onKeyDown : keys} />
    </Context.Provider>
  );
});

export interface AccordionItemProps extends Omit<CollapsibleProps, 'open' | 'defaultOpen' | 'onOpenChange'> {
  /** This item's value; unique within the accordion. The accordion's `value` names the open items. */
  value: string;
}

/** One collapsible section. Give it a unique `value` and put an `AccordionTrigger` and an `AccordionContent` inside. */
export const AccordionItem = forwardRef<HTMLDivElement, AccordionItemProps>(function AccordionItem(
  {value, disabled: disabledProp, className, ...rest},
  ref,
) {
  const a = use(Context, 'AccordionItem');
  const open = Boolean(value) && a.value.includes(value);
  const disabled = a.disabled || disabledProp;
  const triggerId = useId();
  return (
    <ItemContext.Provider value={{open, disabled, triggerId}}>
      <Collapsible
        data-orientation={a.orientation}
        {...rest}
        className={cx('acc-item', className)}
        ref={ref}
        disabled={disabled}
        open={open}
        onOpenChange={(o) => a.set(value, o)}
      />
    </ItemContext.Provider>
  );
});

/** Props of `AccordionTrigger`. */
export type AccordionTriggerProps = CollapsibleTriggerProps;

/** The heading button that opens and closes its item; wrapped in an h-level header so it appears in the page outline. */
export const AccordionTrigger = forwardRef<HTMLButtonElement, AccordionTriggerProps>(function AccordionTrigger(
  {className, ...rest},
  ref,
) {
  const a = use(Context, 'AccordionTrigger');
  const item = use(ItemContext, 'AccordionTrigger');
  return (
    <h3
      className="acc-header"
      data-orientation={a.orientation}
      data-state={item.open ? 'open' : 'closed'}
      data-disabled={item.disabled ? '' : undefined}
    >
      <CollapsibleTrigger
        aria-disabled={(item.open && !a.collapsible) || undefined}
        data-orientation={a.orientation}
        id={item.triggerId}
        {...rest}
        ref={ref}
        className={cx('acc-trigger', className)}
      />
    </h3>
  );
});

/** Props of `AccordionContent`. */
export type AccordionContentProps = CollapsibleContentProps;

/** The panel revealed when the item is open; its children sit inside a padded body. Closed panels are found by the browser's Find in page where `hidden="until-found"` is supported. */
export const AccordionContent = forwardRef<HTMLDivElement, AccordionContentProps>(function AccordionContent(
  {className, children, style, ...rest},
  ref,
) {
  const a = use(Context, 'AccordionContent');
  const item = use(ItemContext, 'AccordionContent');
  return (
    <CollapsiblePanel
      role="region"
      aria-labelledby={item.triggerId}
      data-orientation={a.orientation}
      {...rest}
      ref={ref}
      className="acc-content"
      style={
        {
          '--radix-accordion-content-height': 'var(--radix-collapsible-content-height)',
          '--radix-accordion-content-width': 'var(--radix-collapsible-content-width)',
          ...style,
        } as CSSProperties
      }
    >
      <div className={cx('acc-body', className)}>{children}</div>
    </CollapsiblePanel>
  );
});
