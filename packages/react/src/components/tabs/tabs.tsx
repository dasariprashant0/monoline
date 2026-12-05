'use client';
import {createContext, forwardRef, useContext, useId, type ButtonHTMLAttributes, type HTMLAttributes} from 'react';
import {useDirection} from '../direction-provider';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {chain, tabStop, useFirstTabIndex, useRovingFocus, type TabStop} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';

type Ctx = {
  id: string;
  value: string;
  select: (v: string) => void;
  orientation: 'horizontal' | 'vertical';
  dir: 'ltr' | 'rtl';
  manual: boolean;
  stop: TabStop;
};
const TabsCtx = createContext<Ctx | null>(null);
const useTabs = () => {
  const c = useContext(TabsCtx);
  if (!c) throw new Error('Monoline: Tabs parts must be inside <Tabs>.');
  return c;
};

/** Props of Tabs: `value`, `defaultValue`, `onValueChange`, `orientation`, `dir`, `activationMode`. */
export interface TabsProps extends HTMLAttributes<HTMLDivElement> {
  /** The selected tab's `value` when controlled. Pair with `onValueChange`. */
  value?: string | undefined;
  /** The tab selected at first when uncontrolled. */
  defaultValue?: string | undefined;
  /** Called with the new tab's `value` when the user selects it. */
  onValueChange?: ((value: string) => void) | undefined;
  /** `horizontal` (Left/Right arrows, the default) or `vertical` (Up/Down). */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Reading direction; in `rtl` ArrowLeft goes to the next tab. Defaults to the `DirectionProvider`, else `ltr`. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** `automatic` (the default) selects a tab when it gets focus; `manual` waits for Enter, Space or a click. */
  activationMode?: 'automatic' | 'manual' | undefined;
  /** Renders the root's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}

/** The root of a tabbed interface. Use `value` and `onValueChange` (or `defaultValue`); put a `TabsList` and one `TabsContent` per tab inside. */
export const Tabs = forwardRef<HTMLDivElement, TabsProps>(function Tabs(
  {
    className,
    value: valueProp,
    defaultValue,
    onValueChange,
    orientation = 'horizontal',
    dir: dirProp,
    activationMode,
    asChild,
    ...rest
  },
  ref,
) {
  const dir = useDirection(dirProp);
  const [value, select] = useControllableState({
    value: valueProp,
    defaultValue: defaultValue ?? '',
    onChange: onValueChange,
  });
  const Comp = asChild ? Slot : 'div';
  return (
    <TabsCtx.Provider
      value={{
        id: useId(),
        value,
        select,
        orientation,
        dir,
        manual: activationMode === 'manual',
        stop: tabStop(value !== ''),
      }}
    >
      <Comp dir={dir} data-orientation={orientation} {...rest} ref={ref} className={cx('tabs-root', className)} />
    </TabsCtx.Provider>
  );
});

interface TabsListBase extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label' | 'aria-labelledby'> {
  /** Arrow past the last tab wraps to the first, and back. Default true. */
  loop?: boolean | undefined;
  /** Renders the list's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** What the tabs are about, for example "Account settings". Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

/** Props of TabsList. */
export type TabsListProps = TabsListBase & Name;

/** The row of tab buttons: one Tab stop; arrow keys, Home and End move between the tabs. */
export const TabsList = forwardRef<HTMLDivElement, TabsListProps>(function TabsList(
  {className, loop, asChild, ...rest},
  ref,
) {
  const {orientation, dir} = useTabs();
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      role="tablist"
      aria-orientation={orientation}
      data-orientation={orientation}
      {...rest}
      {...useRovingFocus({orientation, dir, loop}, ref, rest)}
      className={cx('tabs-list', className)}
    />
  );
});

/** Props of TabsTrigger. */
export interface TabsTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Matches the `value` of the `TabsContent` this tab shows. */
  value: string;
  /** Renders the tab's props onto its only child instead of a `button`. */
  asChild?: boolean | undefined;
}

/** One tab button; its `value` must match a `TabsContent`. */
export const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(function TabsTrigger(
  {className, value, disabled = false, asChild, onMouseDown, onKeyDown, onFocus, ...rest},
  ref,
) {
  const {id, value: current, select, orientation, manual, stop} = useTabs();
  const selected = value === current;
  const first = useFirstTabIndex(stop, selected, disabled);
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type="button"
      role="tab"
      aria-selected={selected}
      aria-controls={`${id}-content-${value}`}
      data-state={selected ? 'active' : 'inactive'}
      data-disabled={disabled ? '' : undefined}
      data-orientation={orientation}
      data-roving-item=""
      tabIndex={first}
      disabled={disabled}
      id={`${id}-trigger-${value}`}
      {...rest}
      ref={ref}
      className={cx('tabs-trigger', className)}
      // As Radix: a plain left press selects at once; any other press does not even focus.
      onMouseDown={chain(onMouseDown, (e) => {
        if (!disabled && e.button === 0 && !e.ctrlKey) {
          e.currentTarget.focus();
          select(value);
        } else e.preventDefault();
      })}
      onKeyDown={chain(onKeyDown, (e) => {
        if (!disabled && e.target === e.currentTarget && (e.key === ' ' || e.key === 'Enter')) select(value);
      })}
      onFocus={chain(onFocus, () => {
        if (!selected && !disabled && !manual) select(value);
      })}
    />
  );
});

/** Props of TabsContent. */
export interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Matches the `value` of the `TabsTrigger` that shows this panel. */
  value: string;
  /** Keeps the panel's content mounted and visible while inactive, for your own show/hide (style `[data-state="inactive"]`). */
  forceMount?: true | undefined;
  /** Renders the panel's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}

/** The panel shown when the tab with the same `value` is selected. Inactive panels stay in the DOM, `hidden` and empty, so every tab's `aria-controls` points at an element. */
export const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(function TabsContent(
  {className, value, forceMount, asChild, children, ...rest},
  ref,
) {
  const {id, value: current, orientation} = useTabs();
  const selected = value === current;
  const present = forceMount || selected;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      data-state={selected ? 'active' : 'inactive'}
      data-orientation={orientation}
      role="tabpanel"
      aria-labelledby={`${id}-trigger-${value}`}
      hidden={!present}
      id={`${id}-content-${value}`}
      tabIndex={0}
      {...rest}
      ref={ref}
      className={cx('tabs-content', className)}
    >
      {present ? children : null}
    </Comp>
  );
});
