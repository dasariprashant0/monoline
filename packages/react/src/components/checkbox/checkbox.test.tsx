import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Field} from '../field';
import {Checkbox} from './checkbox';

describe('Checkbox', () => {
  it('toggles with click and Space, and reports the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="Replies" onCheckedChange={onChange} />);
    const box = screen.getByRole('checkbox', {name: 'Replies'});
    await user.click(box);
    expect(box).toBeChecked();
    box.focus();
    await user.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(onChange).toHaveBeenNthCalledWith(1, true);
    expect(onChange).toHaveBeenNthCalledWith(2, false);
  });
  it('clicking the label toggles it', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Replies" />);
    await user.click(screen.getByText('Replies'));
    expect(screen.getByRole('checkbox')).toBeChecked();
  });
  it('supports indeterminate', () => {
    render(<Checkbox label="All" checked="indeterminate" onCheckedChange={() => {}} />);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'mixed');
  });
  it('does not toggle when disabled', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="No" disabled />);
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
  it('does not toggle on Enter', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Replies" />);
    screen.getByRole('checkbox').focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
  it('renders the Radix state attributes, and the mark only while checked or indeterminate', () => {
    const {rerender} = render(<Checkbox aria-label="A" disabled required />);
    const box = screen.getByRole('checkbox');
    expect(box).toHaveAttribute('type', 'button');
    expect(box).toHaveAttribute('data-state', 'unchecked');
    expect(box).toHaveAttribute('data-disabled', '');
    expect(box).toHaveAttribute('aria-required', 'true');
    expect(box.querySelector('.checkbox-mark')).toBeNull();
    rerender(<Checkbox aria-label="A" checked onCheckedChange={() => {}} />);
    expect(box.querySelector('[data-state="checked"] > .checkbox-mark')).not.toBeNull();
    rerender(<Checkbox aria-label="A" checked="indeterminate" onCheckedChange={() => {}} />);
    expect(box).toHaveAttribute('data-state', 'indeterminate');
    expect(box.querySelector('path')).toHaveAttribute('d', 'M2 5h6');
  });
  it('shows the dash for an uncontrolled indeterminate box (the Radix version showed the tick)', () => {
    render(<Checkbox aria-label="All" defaultChecked="indeterminate" />);
    expect(screen.getByRole('checkbox').querySelector('path')).toHaveAttribute('d', 'M2 5h6');
  });
  it('goes from indeterminate to checked on click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox aria-label="All" defaultChecked="indeterminate" onCheckedChange={onChange} />);
    await user.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
  });
  it('is controlled by checked: it reports the request and waits for the parent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox aria-label="A" checked={false} onCheckedChange={onChange} />);
    await user.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  describe('in a form', () => {
    const data = (form: HTMLFormElement) => [...new FormData(form).entries()];
    const hidden = (form: HTMLFormElement) => form.querySelector('input[type=checkbox]') as HTMLInputElement;
    it('submits name=value only while checked; indeterminate is not sent', async () => {
      const user = userEvent.setup();
      render(
        <form aria-label="f">
          <Checkbox label="Replies" name="replies" value="yes" defaultChecked="indeterminate" />
        </form>,
      );
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(data(form)).toEqual([]);
      await user.click(screen.getByRole('checkbox'));
      expect(data(form)).toEqual([['replies', 'yes']]);
      await user.click(screen.getByRole('checkbox'));
      expect(data(form)).toEqual([]);
    });
    it('mirrors indeterminate on the hidden input', async () => {
      const {rerender} = render(
        <form aria-label="f">
          <Checkbox aria-label="All" name="all" checked={false} onCheckedChange={() => {}} />
        </form>,
      );
      rerender(
        <form aria-label="f">
          <Checkbox aria-label="All" name="all" checked="indeterminate" onCheckedChange={() => {}} />
        </form>,
      );
      expect(hidden(screen.getByRole('form') as HTMLFormElement).indeterminate).toBe(true);
    });
    it('submits with the form named by `form`, and not while disabled', () => {
      render(
        <>
          <form id="other" aria-label="f" />
          <Checkbox aria-label="A" name="a" form="other" defaultChecked />
          <form aria-label="g">
            <Checkbox aria-label="B" name="b" defaultChecked disabled />
          </form>
        </>,
      );
      const [f, g] = screen.getAllByRole('form') as HTMLFormElement[];
      expect(data(f as HTMLFormElement)).toEqual([['a', 'on']]);
      expect(data(g as HTMLFormElement)).toEqual([]);
    });
    it('blocks submit while required and unchecked', async () => {
      const user = userEvent.setup();
      render(
        <form aria-label="f">
          <Checkbox label="Terms" name="terms" required />
        </form>,
      );
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(form.checkValidity()).toBe(false);
      await user.click(screen.getByRole('checkbox'));
      expect(form.checkValidity()).toBe(true);
    });
    it('goes back to its first state on form reset and reports it', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <form aria-label="f">
          <Checkbox label="Replies" name="replies" defaultChecked onCheckedChange={onChange} />
          <button type="reset">Reset</button>
        </form>,
      );
      await user.click(screen.getByRole('checkbox'));
      expect(screen.getByRole('checkbox')).not.toBeChecked();
      await user.click(screen.getByRole('button', {name: 'Reset'}));
      expect(screen.getByRole('checkbox')).toBeChecked();
      expect(onChange).toHaveBeenLastCalledWith(true);
      expect(data(screen.getByRole('form') as HTMLFormElement)).toEqual([['replies', 'on']]);
    });
    it("fires the form's onChange once per toggle, and its onClick once", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <Checkbox label="Replies" name="replies" />
        </form>,
      );
      await user.click(screen.getByRole('checkbox'));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onClick).toHaveBeenCalledTimes(1);
    });
    it("fires nothing on the form when the consumer's onClick stops propagation, as Radix does", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <Checkbox label="Terms" name="terms" onClick={(e) => e.stopPropagation()} />
        </form>,
      );
      await user.click(screen.getByRole('checkbox'));
      expect(screen.getByRole('checkbox')).toBeChecked();
      expect([onChange.mock.calls.length, onClick.mock.calls.length]).toEqual([0, 0]);
    });
  });

  it('takes required from its Field and joins its own aria-describedby to the hint', () => {
    render(
      <Field label="Terms" hint="Read them first." required>
        <Checkbox aria-describedby="own" />
      </Field>,
    );
    const el = screen.getByRole('checkbox', {name: 'Terms'});
    expect(el).toHaveAttribute('aria-required', 'true');
    expect(el.getAttribute('aria-describedby')?.split(' ')).toContain('own');
    expect(el).toHaveAccessibleDescription(/Read them first/);
  });
  it('has no axe violations', async () => {
    const {container} = render(<Checkbox label="Replies" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
