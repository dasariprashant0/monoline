import {createRef} from 'react';
import {DirectionProvider} from '../direction-provider';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {SegmentedControl} from './segmented-control';

const options = [
  {value: 'day', label: 'Day'},
  {value: 'week', label: 'Week'},
  {value: 'month', label: 'Month'},
];

describe('SegmentedControl', () => {
  it('selects the first option by default and exposes radios', () => {
    render(<SegmentedControl aria-label="Range" options={options} />);
    expect(screen.getByRole('radiogroup', {name: 'Range'})).toBeInTheDocument();
    expect(screen.getByRole('radio', {name: 'Day'})).toBeChecked();
  });
  it('changes on click and reports it', async () => {
    const user = userEvent.setup();
    const fn = vi.fn();
    render(<SegmentedControl aria-label="Range" options={options} onValueChange={fn} />);
    await user.click(screen.getByRole('radio', {name: 'Week'}));
    expect(fn).toHaveBeenCalledWith('week');
    expect(screen.getByRole('radio', {name: 'Week'})).toBeChecked();
  });
  it('cannot be emptied by pressing the active option', async () => {
    const user = userEvent.setup();
    render(<SegmentedControl aria-label="Range" options={options} defaultValue="week" />);
    await user.click(screen.getByRole('radio', {name: 'Week'}));
    expect(screen.getByRole('radio', {name: 'Week'})).toBeChecked();
  });
  it('moves with arrow keys', async () => {
    const user = userEvent.setup();
    render(<SegmentedControl aria-label="Range" options={options} />);
    await user.tab();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(screen.getByRole('radio', {name: 'Week'})).toBeChecked();
  });
  it('has no axe violations', async () => {
    const {container} = render(<SegmentedControl aria-label="Range" options={options} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('SegmentedControl (Radix parity)', () => {
  const opts = [
    {value: 'day', label: 'Day'},
    {value: 'week', label: 'Week', disabled: true},
    {value: 'month', label: 'Month'},
  ];
  const radio = (name: string) => screen.getByRole('radio', {name});
  it('is controlled by value', async () => {
    const user = userEvent.setup();
    const fn = vi.fn();
    const {rerender} = render(<SegmentedControl aria-label="Range" options={opts} value="day" onValueChange={fn} />);
    await user.click(radio('Month'));
    expect(fn).toHaveBeenCalledWith('month');
    expect(radio('Day')).toBeChecked();
    rerender(<SegmentedControl aria-label="Range" options={opts} value="month" onValueChange={fn} />);
    expect(radio('Month')).toBeChecked();
    expect(radio('Month')).toHaveAttribute('data-state', 'on');
  });
  it('is one Tab stop on the selected segment, skips disabled ones and wraps', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SegmentedControl aria-label="Range" options={opts} defaultValue="month" />
        <button type="button">after</button>
      </>,
    );
    await user.tab();
    expect(radio('Month')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(radio('Day')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(radio('Month')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(radio('Day')).toHaveFocus();
    expect(radio('Month')).toBeChecked();
    await user.tab();
    expect(screen.getByRole('button', {name: 'after'})).toHaveFocus();
  });
  it('follows the DirectionProvider in rtl', async () => {
    const user = userEvent.setup();
    render(
      <DirectionProvider dir="rtl">
        <SegmentedControl aria-label="Range" options={opts} />
      </DirectionProvider>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('dir', 'rtl');
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(radio('Month')).toHaveFocus();
  });
  it('disabled disables every segment; forwards the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<SegmentedControl ref={ref} aria-label="Range" options={opts} disabled />);
    expect(ref.current).toBe(screen.getByRole('radiogroup'));
    for (const r of screen.getAllByRole('radio')) {
      expect(r).toBeDisabled();
      expect(r).toHaveAttribute('data-disabled', '');
    }
  });
});

describe('SegmentedControl name (ADR 0019)', () => {
  it('takes aria-labelledby instead of aria-label, and the type needs one of them', () => {
    render(
      <>
        <h2 id="view">View</h2>
        <SegmentedControl aria-labelledby="view" options={[{value: 'a', label: 'A'}]} />
      </>,
    );
    expect(screen.getByRole('radiogroup', {name: 'View'})).toBeTruthy();
    // @ts-expect-error a SegmentedControl needs aria-label or aria-labelledby
    expect(<SegmentedControl options={[]} />).toBeTruthy();
  });
});
