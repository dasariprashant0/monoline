'use client';
import {useCallback, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type Ref} from 'react';
import {setRefs} from './overlay';
import {useIsoLayoutEffect} from './use-iso-layout-effect';

/** Options of `useRovingFocus`. */
export interface RovingFocusOptions {
  /** Which arrows move focus: `horizontal` (Left/Right), `vertical` (Up/Down), or both when undefined. */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Text direction; in `rtl` ArrowLeft moves forward. Undefined reads the nearest `dir` attribute, then the computed CSS direction. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** Arrow past the last item wraps to the first, and back. Default true. */
  loop?: boolean | undefined;
  /** Click the item that an arrow, Home or End moves to, so moving also selects (the radio pattern). Default false. */
  select?: boolean | undefined;
  /** False turns roving off: no keys handled and every item keeps its own tab stop. Default true. */
  enabled?: boolean | undefined;
}

/** The container's own `ref`, `onKeyDown`, `onFocus` and `onBlur`, which run before the group's and can `preventDefault()`. */
interface Own<T> {
  onKeyDown?: ((e: KeyboardEvent<T>) => void) | undefined;
  onFocus?: ((e: FocusEvent<T>) => void) | undefined;
  onBlur?: ((e: FocusEvent<T>) => void) | undefined;
}

/** Runs `theirs`, then `ours` unless `theirs` called `preventDefault()`: how Radix composed a part's handlers with the consumer's. */
export const chain =
  <E extends {defaultPrevented: boolean}>(theirs: ((e: E) => void) | undefined, ours: (e: E) => void) =>
  (e: E) => {
    theirs?.(e);
    if (!e.defaultPrevented) ours(e);
  };

const groups = new WeakSet<Element>();
const KEYS: Record<string, number> = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1};
const ACTIVE = '[data-state=active],[data-state=on],[data-state=checked]';

/**
 * Roving focus for a composite widget (tablist, toolbar, radio or toggle group): the group is one Tab stop and the
 * arrow keys, Home/End and PageUp/PageDown move between its items. Mark each item with `data-roving-item` and spread
 * the returned props on the container. Items of a nested group belong to that group only. Disabled items
 * (`disabled` or `data-disabled`) are skipped. The Tab stop is the item focused last while focus is inside; when
 * focus leaves, it goes back to the first active item (`data-state` `active`, `on` or `checked`), else stays on the
 * last one; with neither, it is the first enabled item. Keys with Ctrl, Alt, Meta or Shift are left alone.
 * Returns `{ref, onKeyDown, onFocus, onBlur}`. The hook itself acts from the first layout effect on; for one Tab
 * stop in the server HTML and before hydration, the items also render a first `tabIndex` from `tabStop` and
 * `useFirstTabIndex` (or the component computes it, when it renders the items itself).
 * @example <div role="toolbar" {...rest} {...useRovingFocus({orientation: 'horizontal'}, ref, rest)}>
 */
export function useRovingFocus<T extends HTMLElement>(
  {orientation, dir, loop = true, select = false, enabled = true}: RovingFocusOptions,
  ref?: Ref<T> | undefined,
  own: Own<T> = {},
) {
  const root = useRef<T | null>(null);
  const last = useRef<HTMLElement | null>(null);
  const items = (all?: boolean) =>
    [...(root.current?.querySelectorAll<HTMLElement>('[data-roving-item]') ?? [])].filter((el) => {
      let p = el.parentElement;
      while (p && !groups.has(p)) p = p.parentElement;
      return p === root.current && (all || !el.matches('[disabled],[data-disabled]'));
    });
  const written = useRef<HTMLElement[]>([]);
  const sync = () => {
    if (!enabled) {
      // Roving turned off: give back the Tab stops we took, so every item is reachable again.
      for (const el of written.current) el.removeAttribute('tabindex');
      written.current = [];
      return;
    }
    const live = items();
    const stop = live.find((el) => el === last.current) ?? live.find((el) => el.matches(ACTIVE)) ?? live[0];
    written.current = items(true);
    for (const el of written.current) el.tabIndex = el === stop ? 0 : -1;
  };
  const latest = useRef(sync);
  latest.current = sync;
  useIsoLayoutEffect(sync);
  // Items can change without the group rendering (their own state disables, adds or removes them); sync then too,
  // or the group can be left with no Tab stop at all.
  useIsoLayoutEffect(() => {
    if (!root.current) return;
    const mo = new MutationObserver(() => latest.current());
    mo.observe(root.current, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'data-disabled'],
    });
    return () => mo.disconnect();
  }, []);

  return {
    ref: useCallback(
      (n: T | null) => {
        root.current = n;
        if (n) groups.add(n);
        setRefs(n, ref);
      },
      [ref],
    ),
    onKeyDown(e: KeyboardEvent<T>) {
      own.onKeyDown?.(e);
      if (!enabled || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const live = items();
      const at = live.indexOf(e.target as HTMLElement);
      if (at < 0) return;
      const el = e.currentTarget;
      const rtl = (dir ?? el.closest('[dir]')?.getAttribute('dir') ?? getComputedStyle(el).direction) === 'rtl';
      const key = rtl && e.key === 'ArrowLeft' ? 'ArrowRight' : rtl && e.key === 'ArrowRight' ? 'ArrowLeft' : e.key;
      const step = KEYS[key];
      const axis = key === 'ArrowLeft' || key === 'ArrowRight' ? 'horizontal' : 'vertical';
      let to: number;
      if (key === 'Home' || key === 'PageUp') to = 0;
      else if (key === 'End' || key === 'PageDown') to = live.length - 1;
      else if (step && (!orientation || orientation === axis)) {
        to = at + step;
        if (loop) to = (to + live.length) % live.length;
        else if (to < 0 || to >= live.length) return void e.preventDefault();
      } else return;
      e.preventDefault();
      const next = live[to]!;
      next.focus();
      if (select && next !== e.target) next.click();
    },
    onFocus(e: FocusEvent<T>) {
      own.onFocus?.(e);
      if (items().includes(e.target as HTMLElement)) {
        last.current = e.target as HTMLElement;
        sync();
      }
    },
    onBlur(e: FocusEvent<T>) {
      own.onBlur?.(e);
      if (root.current?.contains(e.relatedTarget as Node | null)) return;
      if (items().some((el) => el.matches(ACTIVE))) last.current = null;
      sync();
    },
  };
}

/** A group's claim on its first Tab stop, shared with the items through context. Create a new one on every group render. */
export interface TabStop {
  /** Some item is active (selected, on or checked); then only active items may claim the stop. */
  active: boolean;
  /** The `useId` of the item that claimed it. */
  who?: string | undefined;
}

/** A fresh `TabStop` for this render of a group; `active` says whether some item is selected, on or checked. */
export const tabStop = (active: boolean): TabStop => ({active});

/**
 * The `tabIndex` an item renders on its first render, so the server HTML and the page before hydration already have
 * one Tab stop per group: 0 for the first enabled active item, or the first enabled item when none is active, -1 for
 * the rest. Undefined on any render without a `stop` (roving off). While roving is on, later renders return the same
 * value, so React never writes `tabIndex` again and `useRovingFocus` owns it after mount.
 */
export function useFirstTabIndex(stop: TabStop | undefined, active: boolean, disabled: boolean): number | undefined {
  const id = useId();
  // Claiming during render is safe here: the claim is keyed by `useId`, so a repeated render (Strict Mode) of the
  // same item gets the same answer, and server and hydration render the items in the same order.
  const [first] = useState(() => {
    if (!stop) return undefined;
    if (disabled || (stop.active && !active)) return -1;
    stop.who ??= id;
    return stop.who === id ? 0 : -1;
  });
  // With roving off (now or later) the item renders no tabIndex, so React removes the one it rendered first.
  return stop ? first : undefined;
}
