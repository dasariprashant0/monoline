'use client';
import {createContext, forwardRef, useContext, type HTMLAttributes} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {tabStop, useFirstTabIndex, useRovingFocus, type TabStop} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';
import {useDirection} from '../direction-provider';
import {Toggle} from '../toggle';
import type {ToggleBaseProps, ToggleLabel} from '../toggle/toggle';

/** Props shared by both kinds of ToggleGroup. */
export interface ToggleGroupBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label' | 'aria-labelledby'> {
  /** Disables every item. Default false. */
  disabled?: boolean | undefined;
  /** Arrow keys move between items and the group is one Tab stop. False makes every item its own Tab stop. Default true. */
  rovingFocus?: boolean | undefined;
  /** Arrow past the last item wraps to the first, and back. Default true. */
  loop?: boolean | undefined;
  /** `horizontal` takes Left/Right arrows, `vertical` Up/Down; unset takes both. */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Reading direction; in `rtl` ArrowLeft goes to the next item. Defaults to the `DirectionProvider`, else `ltr`. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** Renders the group's props onto its only child instead of a `div`. */
  asChild?: boolean | undefined;
}
/** Props of a `type="single"` ToggleGroup: at most one item on, shown as a radio group. */
export interface ToggleGroupSingleProps extends ToggleGroupBaseProps {
  /** One item at most is on. */
  type: 'single';
  /** The pressed item's `value` (`''` for none) when controlled. Pair with `onValueChange`. */
  value?: string | undefined;
  /** The item pressed at first when uncontrolled. Default none. */
  defaultValue?: string | undefined;
  /** Called with the pressed item's `value`, or `''` when the user presses the active item again. */
  onValueChange?: ((value: string) => void) | undefined;
}
/** Props of a `type="multiple"` ToggleGroup: any number on, shown as a toolbar of toggle buttons. */
export interface ToggleGroupMultipleProps extends ToggleGroupBaseProps {
  /** Any number of items can be on. */
  type: 'multiple';
  /** The pressed items' values when controlled. Pair with `onValueChange`. */
  value?: string[] | undefined;
  /** The items pressed at first when uncontrolled. Default none. */
  defaultValue?: string[] | undefined;
  /** Called with the pressed items' values, in the order they were pressed. */
  onValueChange?: ((value: string[]) => void) | undefined;
}
/** Props of ToggleGroup: `type`, `value`, `defaultValue`, `onValueChange`, `disabled`, `orientation`, `rovingFocus`. */
export type ToggleGroupProps = (ToggleGroupSingleProps | ToggleGroupMultipleProps) & Name;

/** `aria-label` or `aria-labelledby` is required: the type fails without a name (ADR 0019). */
type Name =
  | {
      /** Names the group, for example "Text alignment". Required unless `aria-labelledby` is set. */
      'aria-label': string;
      /** The id of the element that names it. Use it instead of `aria-label` when a visible heading already says it. */
      'aria-labelledby'?: string | undefined;
    }
  | {'aria-label'?: string | undefined; 'aria-labelledby': string};

type Ctx = {
  single: boolean;
  on: string[];
  set: (item: string, pressed: boolean) => void;
  disabled: boolean;
  roving: boolean;
  orientation: 'horizontal' | 'vertical' | undefined;
  stop: TabStop | undefined;
};
const GroupCtx = createContext<Ctx | null>(null);

/** `type="single"` for one choice (a `radiogroup` of `radio` items) or `type="multiple"` (a `toolbar` of `aria-pressed` buttons). One Tab stop; arrow keys, Home and End move between items; Space and Enter toggle. */
export const ToggleGroup = forwardRef<HTMLDivElement, ToggleGroupProps>(function ToggleGroup(
  {
    type,
    value: valueProp,
    defaultValue,
    onValueChange,
    disabled = false,
    rovingFocus = true,
    loop,
    orientation,
    dir: dirProp,
    asChild,
    className,
    ...rest
  },
  ref,
) {
  const dir = useDirection(dirProp);
  const single = type === 'single';
  const [value, setValue] = useControllableState<string | string[]>({
    value: valueProp,
    defaultValue: defaultValue ?? (single ? '' : []),
    onChange: onValueChange as ((v: string | string[]) => void) | undefined,
  });
  const on = typeof value === 'string' ? (value ? [value] : []) : value;
  const set = (item: string, pressed: boolean) =>
    setValue(single ? (pressed ? item : '') : pressed ? [...on, item] : on.filter((v) => v !== item));
  const roving = useRovingFocus({orientation, dir, loop, enabled: rovingFocus}, ref, rest);
  const Comp = asChild ? Slot : 'div';
  return (
    <GroupCtx.Provider
      value={{
        single,
        on,
        set,
        disabled,
        roving: rovingFocus,
        orientation,
        stop: rovingFocus ? tabStop(on.length > 0) : undefined,
      }}
    >
      <Comp
        role={single ? 'radiogroup' : 'toolbar'}
        dir={dir}
        data-orientation={rovingFocus ? orientation : undefined}
        {...rest}
        {...roving}
        className={cx('toggle-group', className)}
      />
    </GroupCtx.Provider>
  );
});

/** Props of ToggleGroupItem. `pressed` is accepted but the group decides it. */
export type ToggleGroupItemProps = Omit<ToggleBaseProps, 'defaultPressed' | 'onPressedChange'> &
  ToggleLabel & {
    /** This item's value in the group's `value`. */
    value: string;
  };

/** One toggle button in a `ToggleGroup`; give it a `value` and an accessible name. */
export const ToggleGroupItem = forwardRef<HTMLButtonElement, ToggleGroupItemProps>(function ToggleGroupItem(
  {value, disabled, pressed: _ignored, ...rest},
  ref,
) {
  const g = useContext(GroupCtx);
  if (!g) throw new Error('Monoline: ToggleGroupItem must be inside <ToggleGroup>.');
  const pressed = g.on.includes(value);
  const first = useFirstTabIndex(g.stop, pressed, Boolean(g.disabled || disabled));
  return (
    <Toggle
      {...(g.single ? {role: 'radio', 'aria-checked': pressed, 'aria-pressed': undefined} : {})}
      data-orientation={g.roving ? g.orientation : undefined}
      data-roving-item={g.roving ? '' : undefined}
      tabIndex={first}
      {...rest}
      ref={ref}
      pressed={pressed}
      disabled={g.disabled || disabled}
      onPressedChange={(p) => g.set(value, p)}
    />
  );
});
