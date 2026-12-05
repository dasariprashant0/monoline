import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderToString} from 'react-dom/server';
import {axe} from '../../test/axe';
import {RadioGroup, RadioGroupItem} from './radio-group';

const ui = (onValueChange?: (v: string) => void) => (
  <RadioGroup aria-label="Plan" defaultValue="monthly" onValueChange={onValueChange}>
    <RadioGroupItem value="monthly" label="Monthly" />
    <RadioGroupItem value="yearly" label="Yearly" />
  </RadioGroup>
);
const radio = (name: string) => screen.getByRole('radio', {name});

describe('RadioGroup', () => {
  it('selects with click and reports the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(ui(onChange));
    await user.click(screen.getByRole('radio', {name: 'Yearly'}));
    expect(screen.getByRole('radio', {name: 'Yearly'})).toBeChecked();
    expect(onChange).toHaveBeenCalledWith('yearly');
  });
  it('moves focus with arrow keys and selects with Space', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', {name: 'Yearly'})).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('radio', {name: 'Yearly'})).toBeChecked();
  });
  it('renders the Radix attributes', () => {
    render(
      <RadioGroup aria-label="Size" orientation="horizontal" defaultValue="m" required disabled>
        <RadioGroupItem value="s" aria-label="S" />
        <RadioGroupItem value="m" aria-label="M" />
      </RadioGroup>,
    );
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAttribute('aria-orientation', 'horizontal');
    expect(group).toHaveAttribute('data-orientation', 'horizontal');
    expect(group).toHaveAttribute('data-disabled', '');
    expect(group).toHaveAttribute('dir', 'ltr');
    const m = radio('M');
    expect(m).toHaveAttribute('type', 'button');
    expect(m).toHaveAttribute('data-state', 'checked');
    expect(m).toHaveAttribute('data-disabled', '');
    expect(m).toHaveAttribute('data-orientation', 'horizontal');
    expect(m).toBeDisabled();
    expect(m.querySelector('.radio-dot')).toHaveAttribute('data-state', 'checked');
    expect(radio('S').querySelector('.radio-dot')).toBeNull();
  });
  it('arrows move and select, wrap around, and Home and End jump', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <RadioGroup aria-label="P" defaultValue="a" onValueChange={onChange}>
        <RadioGroupItem value="a" aria-label="A" />
        <RadioGroupItem value="b" aria-label="B" />
        <RadioGroupItem value="c" aria-label="C" />
      </RadioGroup>,
    );
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(radio('B')).toHaveFocus();
    expect(radio('B')).toBeChecked();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(radio('A')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(radio('C')).toBeChecked();
    await user.keyboard('{Home}');
    expect(radio('A')).toHaveFocus();
    await user.keyboard('{End}');
    expect(radio('C')).toHaveFocus();
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['b', 'c', 'a', 'c', 'a', 'c']);
  });
  it('stops at the ends with loop={false}, and skips disabled items', async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup aria-label="P" defaultValue="a" loop={false}>
        <RadioGroupItem value="a" aria-label="A" />
        <RadioGroupItem value="b" aria-label="B" disabled />
        <RadioGroupItem value="c" aria-label="C" />
      </RadioGroup>,
    );
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(radio('A')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(radio('C')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(radio('C')).toHaveFocus();
  });
  it('horizontal groups ignore Up and Down; in RTL ArrowLeft moves forward', async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup aria-label="P" defaultValue="a" orientation="horizontal" dir="rtl">
        <RadioGroupItem value="a" aria-label="A" />
        <RadioGroupItem value="b" aria-label="B" />
      </RadioGroup>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('dir', 'rtl');
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(radio('A')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(radio('B')).toHaveFocus();
    expect(radio('B')).toBeChecked();
  });
  it('is one Tab stop: the checked item, or the first enabled one when none is checked', async () => {
    const user = userEvent.setup();
    render(
      <>
        <RadioGroup aria-label="P" defaultValue="b">
          <RadioGroupItem value="a" aria-label="A" />
          <RadioGroupItem value="b" aria-label="B" />
        </RadioGroup>
        <RadioGroup aria-label="Q">
          <RadioGroupItem value="x" aria-label="X" disabled />
          <RadioGroupItem value="y" aria-label="Y" />
          <RadioGroupItem value="z" aria-label="Z" />
        </RadioGroup>
      </>,
    );
    await user.tab();
    expect(radio('B')).toHaveFocus();
    await user.tab();
    expect(radio('Y')).toHaveFocus();
    await user.tab({shift: true});
    expect(radio('B')).toHaveFocus();
  });
  it('does not select on Enter, and a click on the checked item reports nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(ui(onChange));
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowUp}');
    onChange.mockClear();
    radio('Yearly').focus();
    await user.keyboard('{Enter}');
    expect(radio('Monthly')).toBeChecked();
    await user.click(radio('Monthly'));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('is controlled by value: it reports the request and waits for the parent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <RadioGroup aria-label="P" value="a" onValueChange={onChange}>
        <RadioGroupItem value="a" aria-label="A" />
        <RadioGroupItem value="b" aria-label="B" />
      </RadioGroup>,
    );
    await user.click(radio('B'));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(radio('A')).toBeChecked();
  });

  describe('in a form', () => {
    const data = (form: HTMLFormElement) => [...new FormData(form).entries()];
    const plan = (props: Record<string, unknown> = {}) => (
      <form aria-label="f">
        <RadioGroup aria-label="Plan" name="plan" {...props}>
          <RadioGroupItem value="monthly" label="Monthly" />
          <RadioGroupItem value="yearly" label="Yearly" />
        </RadioGroup>
        <button type="reset">Reset</button>
      </form>
    );
    it('submits the chosen value under the group name', async () => {
      const user = userEvent.setup();
      render(plan({defaultValue: 'monthly'}));
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(data(form)).toEqual([['plan', 'monthly']]);
      await user.click(radio('Yearly'));
      expect(data(form)).toEqual([['plan', 'yearly']]);
    });
    it('blocks submit while required and nothing is chosen', async () => {
      const user = userEvent.setup();
      render(plan({required: true}));
      const form = screen.getByRole('form') as HTMLFormElement;
      expect(form.checkValidity()).toBe(false);
      await user.click(radio('Yearly'));
      expect(form.checkValidity()).toBe(true);
    });
    it('goes back to its first value on form reset and reports it', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(plan({defaultValue: 'monthly', onValueChange: onChange}));
      await user.click(radio('Yearly'));
      await user.click(screen.getByRole('button', {name: 'Reset'}));
      expect(radio('Monthly')).toBeChecked();
      expect(onChange).toHaveBeenLastCalledWith('monthly');
      expect(data(screen.getByRole('form') as HTMLFormElement)).toEqual([['plan', 'monthly']]);
    });
    it('does not submit while disabled, and submits with the form named by `form`', () => {
      render(
        <>
          <form id="other" aria-label="f" />
          <RadioGroup aria-label="A" name="a" form="other" defaultValue="1">
            <RadioGroupItem value="1" aria-label="One" />
          </RadioGroup>
          <form aria-label="g">
            <RadioGroup aria-label="B" name="b" defaultValue="1" disabled>
              <RadioGroupItem value="1" aria-label="Uno" />
            </RadioGroup>
          </form>
        </>,
      );
      const [f, g] = screen.getAllByRole('form') as HTMLFormElement[];
      expect(data(f as HTMLFormElement)).toEqual([['a', '1']]);
      expect(data(g as HTMLFormElement)).toEqual([]);
    });
    it("fires the form's onChange for both radios and its onClick once, as Radix does", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <RadioGroup aria-label="Plan" name="plan" defaultValue="monthly">
            <RadioGroupItem value="monthly" label="Monthly" />
            <RadioGroupItem value="yearly" label="Yearly" />
          </RadioGroup>
        </form>,
      );
      await user.click(radio('Yearly'));
      expect([onChange.mock.calls.length, onClick.mock.calls.length]).toEqual([2, 1]);
    });
    it("keeps the chosen radio's events off the form when its onClick stops propagation, as Radix does", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn(),
        onClick = vi.fn();
      render(
        <form aria-label="f" onChange={onChange} onClick={onClick}>
          <RadioGroup aria-label="Plan" name="plan" defaultValue="monthly">
            <RadioGroupItem value="monthly" label="Monthly" />
            <RadioGroupItem value="yearly" label="Yearly" onClick={(e) => e.stopPropagation()} />
          </RadioGroup>
        </form>,
      );
      await user.click(radio('Yearly'));
      expect(radio('Yearly')).toBeChecked();
      // Only the radio that turned off still reports, since its own click was not stopped.
      expect([onChange.mock.calls.length, onClick.mock.calls.length]).toEqual([1, 0]);
    });
  });

  it('server HTML has one Tab stop: the checked item, else the first enabled one', () => {
    const tabStops = (html: string) => {
      const div = document.createElement('div');
      div.innerHTML = html;
      return [...div.querySelectorAll('[role=radio]')].map((r) => r.getAttribute('tabindex'));
    };
    expect(tabStops(renderToString(ui()))).toEqual(['0', '-1']);
    expect(
      tabStops(
        renderToString(
          <RadioGroup aria-label="Q">
            <RadioGroupItem value="x" aria-label="X" disabled />
            <RadioGroupItem value="y" aria-label="Y" />
            <RadioGroupItem value="z" aria-label="Z" />
          </RadioGroup>,
        ),
      ),
    ).toEqual(['-1', '0', '-1']);
    // Items wrapped in other elements get the stop too: the checked one, else the first enabled one.
    expect(
      tabStops(
        renderToString(
          <RadioGroup aria-label="W" defaultValue="z">
            <div>
              <RadioGroupItem value="y" aria-label="Y" />
            </div>
            <div>
              <RadioGroupItem value="z" aria-label="Z" />
            </div>
          </RadioGroup>,
        ),
      ),
    ).toEqual(['-1', '0']);
    expect(
      tabStops(
        renderToString(
          <RadioGroup aria-label="V">
            <div>
              <RadioGroupItem value="x" aria-label="X" disabled />
              <RadioGroupItem value="y" aria-label="Y" />
            </div>
          </RadioGroup>,
        ),
      ),
    ).toEqual(['-1', '0']);
  });
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});
