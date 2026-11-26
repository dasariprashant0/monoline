'use client';
import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {useDirection} from '../direction-provider';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {setRefs} from '../../utils/overlay';
import {useRovingFocus} from '../../utils/roving-focus';
import {Slot} from '../../utils/slot';

interface Ctx {
  value: string | null;
  select: (value: string) => void;
  /** The value whose radio is the server-rendered Tab stop; undefined when the items are not direct children. */
  stop: string | undefined;
  name: string | undefined;
  form: string | undefined;
  required: boolean;
  disabled: boolean;
  inForm: boolean;
  orientation: 'horizontal' | 'vertical' | undefined;
}
const Context = createContext<Ctx | null>(null);

export interface RadioGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'dir'> {
  /** The chosen value, when you control it. `null` or a value no item has means nothing is chosen. */
  value?: string | null | undefined;
  /** The value chosen at first when uncontrolled. */
  defaultValue?: string | undefined;
  /** Called with the value of the radio the user picks, or the first value again on form reset. */
  onValueChange?: ((value: string) => void) | undefined;
  /** Form field name; inside a form the chosen value is submitted under it. */
  name?: string | undefined;
  /** The id of a form elsewhere on the page to submit with, like the native `form` attribute. */
  form?: string | undefined;
  /** Inside a form, nothing chosen blocks submit. Sets `aria-required`. Default false. */
  required?: boolean | undefined;
  /** Disables every radio. Default false. */
  disabled?: boolean | undefined;
  /** Text direction for the arrow keys; defaults to the surrounding `DirectionProvider`, else `ltr`. */
  dir?: 'ltr' | 'rtl' | undefined;
  /** `horizontal` uses Left/Right only, `vertical` Up/Down only; both when unset. */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** Arrow past the last radio wraps to the first. Default true. */
  loop?: boolean | undefined;
  /** Renders the group's props onto its only child element instead of a `<div>`. */
  asChild?: boolean | undefined;
}

/** A set of radios where exactly one can be chosen. Use `value` and `onValueChange` (or `defaultValue`); put `RadioGroupItem`s inside and name the group with `aria-label` or a `Fieldset` legend. */
export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  {
    className,
    value: valueProp,
    defaultValue,
    onValueChange,
    name,
    form,
    required = false,
    disabled = false,
    dir,
    orientation,
    loop = true,
    asChild,
    children,
    ...rest
  },
  ref,
) {
  const direction = useDirection(dir);
  const [value, setValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue: defaultValue ?? null,
    onChange: onValueChange as ((v: string | null) => void) | undefined,
  });
  const root = useRef<HTMLDivElement | null>(null);
  const first = useRef(value).current;
  // True on the server so each radio's hidden input is in the HTML; after mount, only inside a form or with `form`.
  const [inForm, setInForm] = useState(true);
  useEffect(() => setInForm(Boolean(form) || Boolean(root.current?.closest('form'))), [form]);
  useEffect(() => {
    const owner = form ? root.current?.ownerDocument.getElementById(form) : root.current?.closest('form');
    if (!(owner instanceof HTMLFormElement)) return;
    const reset = () => setValue(first);
    owner.addEventListener('reset', reset);
    return () => owner.removeEventListener('reset', reset);
  }, [form, first, setValue]);
  // The server HTML's one Tab stop: the checked radio, else the first enabled one. Only direct children are seen;
  // ponytail: wrapped items fall back to "checked only" until the roving helper syncs on mount.
  const items = Children.toArray(children).flatMap((c) =>
    isValidElement<RadioGroupItemProps>(c) && c.type === RadioGroupItem ? [c.props] : [],
  );
  const stop = items.length
    ? items.some((p) => p.value === value)
      ? (value as string)
      : items.find((p) => !p.disabled && !disabled)?.value
    : undefined;
  const merged = useCallback((n: HTMLDivElement | null) => setRefs(n, ref, root), [ref]);
  const roving = useRovingFocus<HTMLDivElement>({orientation, dir: direction, loop, select: true}, merged, rest);
  const Comp = asChild ? Slot : 'div';
  return (
    <Context.Provider value={{value, select: setValue, stop, name, form, required, disabled, inForm, orientation}}>
      <Comp
        role="radiogroup"
        aria-required={required}
        aria-orientation={orientation}
        data-orientation={orientation}
        data-disabled={disabled ? '' : undefined}
        dir={direction}
        className={cx('radio-group', className)}
        {...rest}
        {...roving}
      >
        {children}
      </Comp>
    </Context.Provider>
  );
});

export interface RadioGroupItemProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'value' | 'checked'> {
  /** The value this radio stands for; the group reports it when the radio is picked. */
  value: string;
  /** Visible label shown next to the radio. Without it, give the item an `aria-label`. */
  label?: ReactNode | undefined;
  /** Accepted for compatibility with the Radix version and ignored: the group's value decides. */
  checked?: boolean | undefined;
  /** Accepted for compatibility with the Radix version and ignored: set `required` on the group. */
  required?: boolean | undefined;
  /** Renders the radio's props onto its dot instead of a button. Kept from the Radix version; you rarely want it. */
  asChild?: boolean | undefined;
}

/** One option in a RadioGroup. Arrow keys move between options and pick them; only one radio is a Tab stop. */
export const RadioGroupItem = forwardRef<HTMLButtonElement, RadioGroupItemProps>(function RadioGroupItem(
  {label, className, value, disabled, checked: _checked, required: _required, asChild, onClick, onKeyDown, ...rest},
  ref,
) {
  const c = useContext(Context);
  if (!c) throw new Error('Monoline: RadioGroupItem must be rendered inside a RadioGroup.');
  const checked = c.value === value;
  const off = c.disabled || Boolean(disabled);
  const input = useRef<HTMLInputElement>(null);
  const firstChecked = useRef(checked).current;
  const prev = useRef(checked);
  const clicked = useRef(false);
  // Keep the hidden radio in step and fire a click on it, so a form's onChange sees both the old and the new choice.
  useEffect(() => {
    const el = input.current;
    if (!el || prev.current === checked) return;
    prev.current = checked;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set?.call(el, checked);
    el.dispatchEvent(new Event('click', {bubbles: true}));
    clicked.current = false;
  }, [checked]);
  const state = checked ? 'checked' : 'unchecked';
  const Comp = asChild ? Slot : 'button';
  const item = (
    <>
      <Comp
        type="button"
        role="radio"
        aria-checked={checked}
        data-state={state}
        data-disabled={off ? '' : undefined}
        data-orientation={c.orientation}
        data-roving-item=""
        disabled={off}
        value={value}
        tabIndex={(c.stop === undefined ? checked : c.stop === value) ? 0 : -1}
        className={cx('radio', className)}
        {...rest}
        ref={ref}
        onKeyDown={(e: Parameters<NonNullable<typeof onKeyDown>>[0]) => {
          onKeyDown?.(e);
          // Radios are picked with Space or the arrows, not Enter.
          if (!e.defaultPrevented && e.key === 'Enter') e.preventDefault();
        }}
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (!checked) {
            clicked.current = true;
            c.select(value);
          }
          // The hidden input's click stands in for this one, so the form sees one click, not two.
          if (c.inForm && !e.isPropagationStopped()) e.stopPropagation();
        }}
      >
        {checked && <span className="radio-dot" data-state={state} data-disabled={off ? '' : undefined} />}
      </Comp>
      {c.inForm && (
        <input
          ref={input}
          type="radio"
          aria-hidden
          tabIndex={-1}
          defaultChecked={firstChecked}
          required={c.required}
          disabled={off}
          name={c.name}
          value={value}
          form={c.form}
          // Only the radio the user picked lets its click reach the form; the one that lost the choice stays quiet.
          onClick={(e) => {
            if (!clicked.current) e.stopPropagation();
          }}
          style={{position: 'absolute', pointerEvents: 'none', opacity: 0, margin: 0, transform: 'translateX(-100%)'}}
        />
      )}
    </>
  );
  return label ? (
    <label className="choice">
      {item}
      <span>{label}</span>
    </label>
  ) : (
    item
  );
});
