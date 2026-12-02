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

export interface SwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'checked' | 'defaultChecked'> {
  /** On or off, when you control it. Pair with `onCheckedChange`. */
  checked?: boolean | undefined;
  /** Starting state when uncontrolled. Default false. */
  defaultChecked?: boolean | undefined;
  /** Called with the new state when the user toggles the switch, or a form reset restores it. */
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  /** Inside a form, the switch blocks submit while off. Sets `aria-required`. */
  required?: boolean | undefined;
  /**
   * Renders the switch's props onto its thumb instead of a button; kept from the Radix version.
   * @deprecated Removed in 1.0 (ADR 0019).
   */
  asChild?: boolean | undefined;
  /** Visible label. Without it, give the switch an `aria-label`. */
  label?: ReactNode | undefined;
  /** Marks the switch as having an error: sets `aria-invalid` and `data-invalid`. */
  invalid?: boolean | undefined;
}

/**
 * An on/off setting that applies at once. Use a Checkbox for a choice you submit later.
 * A native `<button role="switch">`: Space and Enter toggle. Inside a form it adds a hidden checkbox, as Radix did,
 * so `name=value` submits while on, `required` blocks submit while off, and a form reset restores the first state.
 */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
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
    ...rest
  },
  ref,
) {
  const f = useFieldControl(rest);
  const req = required ?? f.required;
  const [checked, setChecked] = useControllableState({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  const btn = useRef<HTMLButtonElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const first = useRef(checked).current;
  const stopped = useRef(false);
  // True on the server so the input is in the HTML; after mount, only inside a form (or with `form`), like Radix.
  const [inForm, setInForm] = useState(true);
  useEffect(() => setInForm(Boolean(form) || Boolean(btn.current?.closest('form'))), [form]);
  // Keep the hidden checkbox in step and fire a bubbling click on it, so a form's onChange sees the toggle.
  useEffect(() => {
    const el = input.current;
    if (!el || el.checked === checked) return;
    // The native setter, so React's change tracking notices.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set?.call(el, checked);
    el.dispatchEvent(new Event('click', {bubbles: !stopped.current}));
    stopped.current = false;
  }, [checked]);
  useEffect(() => {
    const owner = input.current?.form;
    if (!owner) return;
    const reset = () => setChecked(first);
    owner.addEventListener('reset', reset);
    return () => owner.removeEventListener('reset', reset);
  }, [inForm, form, first, setChecked]);
  const mergedRef = useCallback((n: HTMLButtonElement | null) => setRefs(n, ref, btn), [ref]);

  const state = checked ? 'checked' : 'unchecked';
  const Comp = asChild ? Slot : 'button';
  const sw = (
    <>
      <Comp
        type="button"
        role="switch"
        aria-checked={checked}
        aria-required={req}
        data-state={state}
        data-disabled={disabled ? '' : undefined}
        disabled={disabled}
        value={value}
        id={id ?? f.id}
        className={cx('sw', className)}
        {...invalidAttrs(invalid || Boolean(f['aria-invalid']))}
        {...rest}
        aria-describedby={f['aria-describedby'] ?? rest['aria-describedby']}
        ref={mergedRef}
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          // A consumer's stopPropagation() keeps the stand-in click from bubbling too, as with Radix.
          stopped.current = e.isPropagationStopped();
          setChecked(!checked);
          // The hidden input's click stands in for this one, so the form sees one click, not two.
          if (inForm && !e.isPropagationStopped()) e.stopPropagation();
        }}
      >
        <span className="sw-thumb" data-state={state} data-disabled={disabled ? '' : undefined} />
      </Comp>
      {inForm && (
        <input
          ref={input}
          type="checkbox"
          aria-hidden
          tabIndex={-1}
          defaultChecked={first}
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
    <label className="choice" style={{alignItems: 'center'}}>
      {sw}
      <span>{label}</span>
    </label>
  ) : (
    sw
  );
});
