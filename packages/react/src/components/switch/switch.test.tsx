import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Field} from '../field';
import {Switch} from './switch';

describe('Switch', () => {
  it('toggles by click and keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch label="Digest" onCheckedChange={onChange} />);
    const sw = screen.getByRole('switch', {name: 'Digest'});
    await user.click(sw);
    expect(sw).toBeChecked();
    sw.focus();
    await user.keyboard('{Enter}');
    expect(sw).not.toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
  it('is inert when disabled', async () => {
    const user = userEvent.setup();
    render(<Switch label="Off" disabled />);
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).not.toBeChecked();
  });
  it('takes required from its Field and joins its own aria-describedby to the hint', () => {
    render(
      <Field label="Terms" hint="Read them first." required>
        <Switch aria-describedby="own" />
      </Field>,
    );
    const el = screen.getByRole('switch', {name: 'Terms'});
    expect(el).toHaveAttribute('aria-required', 'true');
    expect(el.getAttribute('aria-describedby')?.split(' ')).toContain('own');
    expect(el).toHaveAccessibleDescription(/Read them first/);
  });
  it('has no axe violations', async () => {
    const {container} = render(<Switch label="Digest" />);
    expect(await axe(container)).toHaveNoViolations();
  });
  it('toggles with Space as well as Enter', async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="Digest" />);
    screen.getByRole('switch').focus();
    await user.keyboard(' ');
    expect(screen.getByRole('switch')).toBeChecked();
  });
  it('renders the Radix state attributes', () => {
    render(<Switch aria-label="Digest" defaultChecked disabled required />);
    const sw = screen.getByRole('switch');
    expect(sw).toHaveAttribute('type', 'button');
    expect(sw).toHaveAttribute('data-state', 'checked');
    expect(sw).toHaveAttribute('data-disabled', '');
    expect(sw).toHaveAttribute('aria-required', 'true');
    expect(sw.querySelector('.sw-thumb')).toHaveAttribute('data-state', 'checked');
  });
  it('is controlled by checked: it reports the request and waits for the parent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch aria-label="Digest" checked={false} onCheckedChange={onChange} />);
    await user.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch')).not.toBeChecked();
  });
  it('does not toggle when an onClick calls preventDefault', async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="Digest" onClick={(e) => e.preventDefault()} />);
    await user.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  describe('in a form', () => {
    const data = (form: HTMLFormElement) => [...new FormData(form).entries()];
    it('submits name=value only while on', async () => {
      const user = userEvent.setup();
      render(
        <form aria-label="f">
          <Switch label="Digest" name="digest" />
          <Switch label="Beta" name="beta" value="yes" defaultChecked />
        </form>,
      );
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(data(form)).toEqual([['beta', 'yes']]);
      await user.click(screen.getByRole('switch', {name: 'Digest'}));
      expect(data(form)).toEqual([
        ['digest', 'on'],
        ['beta', 'yes'],
      ]);
    });
    it('submits with the form named by `form`, and not while disabled', () => {
      render(
        <>
          <form id="other" aria-label="f" />
          <Switch aria-label="A" name="a" form="other" defaultChecked />
          <form aria-label="g">
            <Switch aria-label="B" name="b" defaultChecked disabled />
          </form>
        </>,
      );
      const [f, g] = screen.getAllByRole('form') as HTMLFormElement[];
      expect(data(f as HTMLFormElement)).toEqual([['a', 'on']]);
      expect(data(g as HTMLFormElement)).toEqual([]);
    });
    it('blocks submit while required and off', async () => {
      const user = userEvent.setup();
      render(
        <form aria-label="f">
          <Switch label="Terms" name="terms" required />
        </form>,
      );
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(form.checkValidity()).toBe(false);
      await user.click(screen.getByRole('switch'));
      expect(form.checkValidity()).toBe(true);
    });
    it('goes back to its first state on form reset and reports it', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <form aria-label="f">
          <Switch label="Digest" name="digest" defaultChecked onCheckedChange={onChange} />
          <button type="reset">Reset</button>
        </form>,
      );
      await user.click(screen.getByRole('switch'));
      expect(screen.getByRole('switch')).not.toBeChecked();
      await user.click(screen.getByRole('button', {name: 'Reset'}));
      expect(screen.getByRole('switch')).toBeChecked();
      expect(onChange).toHaveBeenLastCalledWith(true);
      expect(data(screen.getByRole('form') as HTMLFormElement)).toEqual([['digest', 'on']]);
    });
    it("fires the form's onChange once per toggle, and its onClick once", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <Switch label="Digest" name="digest" />
        </form>,
      );
      await user.click(screen.getByRole('switch'));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onClick).toHaveBeenCalledTimes(1);
    });
    it("fires nothing on the form when the consumer's onClick stops propagation, as Radix does", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <Switch label="Digest" name="digest" onClick={(e) => e.stopPropagation()} />
        </form>,
      );
      await user.click(screen.getByRole('switch'));
      expect(screen.getByRole('switch')).toBeChecked();
      expect([onChange.mock.calls.length, onClick.mock.calls.length]).toEqual([0, 0]);
    });
  });

  it('can be marked invalid', () => {
    render(<Switch aria-label="Terms" invalid />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('switch')).toHaveAttribute('data-invalid');
  });
});
