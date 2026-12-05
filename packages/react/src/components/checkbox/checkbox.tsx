'use client';
import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {useControllableState} from '../../hooks/use-controllable-state';
import {cx} from '../../utils/cx';
import {setRefs} from '../../utils/overlay';
import {Slot} from '../../utils/slot';
import {invalidAttrs, useFieldControl} from '../field';

/** A checkbox's state: on, off, or `'indeterminate'` (some of a group are on). */
export type CheckedState = boolean | 'indeterminate';

export interface CheckboxProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'checked' | 'defaultChecked'> {
  /** The state, when you control it. Pair with `onCheckedChange`. */
  checked?: CheckedState | undefined;
  /** Starting state when uncontrolled. Default false. */
  defaultChecked?: CheckedState | undefined;
  /** Called with the new state when the user toggles the box, or a form reset restores it. A click on an indeterminate box turns it on. */
  onCheckedChange?: ((checked: CheckedState) => void) | undefined;
  /** Inside a form, the checkbox blocks submit while off. Sets `aria-required`. */
  required?: boolean | undefined;
  /** Renders the checkbox's props onto its mark instead of a button. Kept from the Radix version; you rarely want it. */
  asChild?: boolean | undefined;
  /** Visible label. Without it, give the checkbox an `aria-label`. */
  label?: ReactNode | undefined;
  /** Marks the checkbox as having an error: sets `aria-invalid` and shows the error border. */
  invalid?: boolean | undefined;
}

const Check = () => (
  <svg
    className="checkbox-mark"
    viewBox="0 0 10 10"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M1.5 5.5l2.5 2.5 4.5-5.5" />
  </svg>
);
const Dash = () => (
  <svg
    className="checkbox-mark"
    viewBox="0 0 10 10"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M2 5h6" />
  </svg>
);

/**
 * Checkbox with indeterminate support. `checked` is `boolean | 'indeterminate'`.
 * A native `<button role="checkbox">`: Space toggles, Enter does not (as in Radix). Inside a form it adds a hidden
 * checkbox, as Radix did, so `name=value` submits while on, `required` blocks submit, and a form reset restores the first state.
 * @example <Checkbox label="Replies" defaultChecked onCheckedChange={setOn} />
 */
export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  {
    label,
    invalid,
    className,
    id,
    checked: checkedProp,
    defaultChecked = false,
    onCheckedChange,
    required,
    disabled,
    name,
    value = 'on',
    form,
    asChild,
    onClick,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const f = useFieldControl(rest);
  const req = required ?? f.required;
  const [checked, setChecked] = useControllableState<CheckedState>({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  const mixed = checked === 'indeterminate';
  const btn = useRef<HTMLButtonElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const first = useRef(checked).current;
  // The hidden checkbox below follows Switch's (see switch.tsx): in the server HTML, then only inside a form or with `form`.
  const [inForm, setInForm] = useState(true);
  useEffect(() => setInForm(Boolean(form) || Boolean(btn.current?.closest('form'))), [form]);
  // `indeterminate` is a DOM property only. A change of state (indeterminate to off included) fires one bubbling click.
  const prev = useRef(checked);
  const stopped = useRef(false);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.indeterminate = mixed;
    if (prev.current === checked) return;
    prev.current = checked;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set?.call(el, checked === true);
    el.dispatchEvent(new Event('click', {bubbles: !stopped.current}));
    stopped.current = false;
  }, [checked, mixed]);
  useEffect(() => {
    const owner = input.current?.form;
    if (!owner) return;
    const reset = () => setChecked(first);
    owner.addEventListener('reset', reset);
    return () => owner.removeEventListener('reset', reset);
  }, [inForm, form, first, setChecked]);
  const mergedRef = useCallback((n: HTMLButtonElement | null) => setRefs(n, ref, btn), [ref]);

  const state = mixed ? 'indeterminate' : checked ? 'checked' : 'unchecked';
  const Comp = asChild ? Slot : 'button';
  const box = (
    <>
      <Comp
        type="button"
        role="checkbox"
        aria-checked={mixed ? 'mixed' : checked}
        aria-required={req}
        data-state={state}
        data-disabled={disabled ? '' : undefined}
        disabled={disabled}
        value={value}
        id={id ?? f.id}
        className={cx('checkbox', className)}
        {...invalidAttrs(invalid || Boolean(f['aria-invalid']))}
        {...rest}
        aria-describedby={f['aria-describedby'] ?? rest['aria-describedby']}
        ref={mergedRef}
        onKeyDown={(e: Parameters<NonNullable<typeof onKeyDown>>[0]) => {
          onKeyDown?.(e);
          // WAI-ARIA checkboxes toggle on Space only.
          if (!e.defaultPrevented && e.key === 'Enter') e.preventDefault();
        }}
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          // A consumer's stopPropagation() keeps the stand-in click from bubbling too, as with Radix.
          stopped.current = e.isPropagationStopped();
          setChecked(mixed ? true : !checked);
          if (inForm && !e.isPropagationStopped()) e.stopPropagation();
        }}
      >
        {checked !== false && (
          <span data-state={state} data-disabled={disabled ? '' : undefined} style={{pointerEvents: 'none'}}>
            {mixed ? <Dash /> : <Check />}
          </span>
        )}
      </Comp>
      {inForm && (
        <input
          ref={input}
          type="checkbox"
          aria-hidden
          tabIndex={-1}
          defaultChecked={first === true}
          required={req}
          disabled={disabled}
          name={name}
          value={value}
          form={form}
          style={{position: 'absolute', pointerEvents: 'none', opacity: 0, margin: 0, transform: 'translateX(-100%)'}}
        />
      )}
    </>
  );
  return label ? (
    <label className="choice">
      {box}
      <span>{label}</span>
    </label>
  ) : (
    box
  );
});
