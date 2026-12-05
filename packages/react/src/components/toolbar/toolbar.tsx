'use client';
import {
  createContext,
  forwardRef,
  useContext,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
} from 'react';
import {cx} from '../../utils/cx';
import {chain, tabStop, useFirstTabIndex, useRovingFocus, type TabStop} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';
import {useDirection} from '../direction-provider';

type Orientation = 'horizontal' | 'vertical';
const ToolbarCtx = createContext<{orientation: Orientation; stop?: TabStop | undefined}>({orientation: 'horizontal'});

interface ToolbarBase extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label' | 'aria-labelledby' | 'dir'> {
  /** `horizontal` (Left/Right arrows, the default) or `vertical` (Up/Down). */
  orientation?: Orientation | undefined;
  /** Reading direction; in `rtl` ArrowLeft goes to the next control. Defaults to the `DirectionProvider`, else `ltr`. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** Arrow past the last control wraps to the first, and back. Default true. */
  loop?: boolean | undefined;
  /** Renders the toolbar's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the toolbar, for example "Text formatting". Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

/** Props of Toolbar: `orientation`, `dir`, `loop`. */
export type ToolbarProps = ToolbarBase & Name;

/** A single tab stop that groups related controls; arrow keys, Home and End move between them, skipping disabled ones. Requires `aria-label` or `aria-labelledby`. */
export const Toolbar = forwardRef<HTMLDivElement, ToolbarProps>(function Toolbar(
  {className, orientation = 'horizontal', dir: dirProp, loop, asChild, ...rest},
  ref,
) {
  const dir = useDirection(dirProp);
  const Comp = asChild ? Slot : 'div';
  return (
    <ToolbarCtx.Provider value={{orientation, stop: tabStop(false)}}>
      <Comp
        role="toolbar"
        aria-orientation={orientation}
        dir={dir}
        data-orientation={orientation}
        {...rest}
        {...useRovingFocus({orientation, dir, loop}, ref, rest)}
        className={cx('toolbar', className)}
      />
    </ToolbarCtx.Provider>
  );
});

/** Props of ToolbarButton. */
export interface ToolbarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Renders the button's props onto its only child instead of a `button`. */
  asChild?: boolean | undefined;
}

/** A button inside the toolbar. */
export const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>(function ToolbarButton(
  {className, asChild, ...rest},
  ref,
) {
  const {orientation, stop} = useContext(ToolbarCtx);
  const first = useFirstTabIndex(stop, false, Boolean(rest.disabled));
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type="button"
      data-orientation={orientation}
      data-roving-item=""
      tabIndex={first}
      {...rest}
      ref={ref}
      className={cx('toolbar-item', className)}
    />
  );
});

/** Props of ToolbarLink. */
export interface ToolbarLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Renders the link's props onto its only child instead of an `a`. */
  asChild?: boolean | undefined;
}

/** A link inside the toolbar. Space follows it too, like the buttons beside it. */
export const ToolbarLink = forwardRef<HTMLAnchorElement, ToolbarLinkProps>(function ToolbarLink(
  {className, asChild, onKeyDown, ...rest},
  ref,
) {
  const {orientation, stop} = useContext(ToolbarCtx);
  const first = useFirstTabIndex(stop, false, false);
  const Comp = asChild ? Slot : 'a';
  return (
    <Comp
      data-orientation={orientation}
      data-roving-item=""
      tabIndex={first}
      {...rest}
      ref={ref}
      className={cx('toolbar-item', className)}
      onKeyDown={chain(onKeyDown, (e) => {
        if (e.target === e.currentTarget && e.key === ' ') e.currentTarget.click();
      })}
    />
  );
});

/** Props of ToolbarSeparator. */
export interface ToolbarSeparatorProps extends HTMLAttributes<HTMLDivElement> {
  /** Purely visual: `role="none"` instead of `separator`. Default false. */
  decorative?: boolean | undefined;
  /** Defaults to across the toolbar: `vertical` in a horizontal toolbar and the other way round. */
  orientation?: Orientation | undefined;
  /** Renders the separator's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}

/** A thin divider between groups of controls. */
export const ToolbarSeparator = forwardRef<HTMLDivElement, ToolbarSeparatorProps>(function ToolbarSeparator(
  {className, decorative, orientation, asChild, ...rest},
  ref,
) {
  const across = useContext(ToolbarCtx).orientation === 'horizontal' ? 'vertical' : 'horizontal';
  const o = orientation ?? across;
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp
      data-orientation={o}
      {...(decorative ? {role: 'none'} : {role: 'separator', 'aria-orientation': o === 'vertical' ? o : undefined})}
      {...rest}
      ref={ref}
      className={cx('toolbar-sep', className)}
    />
  );
});
