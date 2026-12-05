import {createRef} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {ToggleGroup, ToggleGroupItem} from './toggle-group';

const ui = (onValueChange?: (v: string) => void) => (
  <ToggleGroup type="single" defaultValue="30" aria-label="Range" onValueChange={onValueChange}>
    <ToggleGroupItem value="7">7 days</ToggleGroupItem>
    <ToggleGroupItem value="30">30 days</ToggleGroupItem>
  </ToggleGroup>
);

describe('ToggleGroup', () => {
  it('selects one item at a time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(ui(onChange));
    expect(screen.getByRole('radio', {name: '30 days'})).toBeChecked();
    await user.click(screen.getByRole('radio', {name: '7 days'}));
    expect(onChange).toHaveBeenCalledWith('7');
    expect(screen.getByRole('radio', {name: '30 days'})).not.toBeChecked();
  });
  it('moves focus with arrow keys', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', {name: '7 days'})).toHaveFocus();
  });
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ToggleGroup (Radix parity)', () => {
  const item = (name: string, role = 'radio') => screen.getByRole(role, {name});
  it('single: pressing the active item empties the value; disabled items are skipped by arrows', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ToggleGroup type="single" defaultValue="a" aria-label="G" onValueChange={onChange}>
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b" disabled>
          B
        </ToggleGroupItem>
        <ToggleGroupItem value="c">C</ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(screen.getByRole('radiogroup', {name: 'G'})).toBeInTheDocument();
    expect(item('A')).toHaveAttribute('data-state', 'on');
    expect(item('A')).not.toHaveAttribute('aria-pressed');
    await user.click(item('A'));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(item('A')).toHaveAttribute('aria-checked', 'false');
    await user.keyboard('{ArrowRight}');
    expect(item('C')).toHaveFocus();
    expect(item('C')).toHaveAttribute('aria-checked', 'false');
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith('c');
  });
  it('multiple: a toolbar of aria-pressed buttons with an array value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ToggleGroup type="multiple" defaultValue={['b']} aria-label="Format" onValueChange={onChange}>
        <ToggleGroupItem value="a">Bold</ToggleGroupItem>
        <ToggleGroupItem value="b">Italic</ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(screen.getByRole('toolbar', {name: 'Format'})).toBeInTheDocument();
    expect(item('Italic', 'button')).toHaveAttribute('aria-pressed', 'true');
    await user.click(item('Bold', 'button'));
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a']);
    await user.click(item('Italic', 'button'));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
  });
  it('is controlled by value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const {rerender} = render(
      <ToggleGroup type="single" value="a" onValueChange={onChange} aria-label="G">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
      </ToggleGroup>,
    );
    await user.click(item('B'));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(item('A')).toBeChecked();
    rerender(
      <ToggleGroup type="single" value="b" onValueChange={onChange} aria-label="G">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(item('B')).toBeChecked();
  });
  it('is one Tab stop on the pressed item; vertical uses Up/Down; rtl swaps Left/Right; Home and End jump', async () => {
    const user = userEvent.setup();
    const three = (p: {orientation?: 'vertical'; dir?: 'rtl'}) => (
      <>
        <button type="button">before</button>
        <ToggleGroup type="single" defaultValue="b" aria-label="G" {...p}>
          <ToggleGroupItem value="a">A</ToggleGroupItem>
          <ToggleGroupItem value="b">B</ToggleGroupItem>
          <ToggleGroupItem value="c">C</ToggleGroupItem>
        </ToggleGroup>
        <button type="button">after</button>
      </>
    );
    const {unmount} = render(three({orientation: 'vertical'}));
    await user.tab();
    await user.tab();
    expect(item('B')).toHaveFocus();
    expect(item('B')).toHaveAttribute('data-orientation', 'vertical');
    await user.keyboard('{ArrowRight}');
    expect(item('B')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(item('C')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(item('A')).toHaveFocus();
    await user.keyboard('{End}');
    expect(item('C')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', {name: 'after'})).toHaveFocus();
    unmount();
    render(three({dir: 'rtl'}));
    expect(screen.getByRole('radiogroup')).toHaveAttribute('dir', 'rtl');
    item('B').focus();
    await user.keyboard('{ArrowLeft}');
    expect(item('C')).toHaveFocus();
  });
  it('disabled on the group disables every item; rovingFocus={false} keeps every item a Tab stop', async () => {
    const user = userEvent.setup();
    const {unmount} = render(
      <ToggleGroup type="multiple" disabled aria-label="G">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(item('A', 'button')).toBeDisabled();
    expect(item('A', 'button')).toHaveAttribute('data-disabled', '');
    unmount();
    render(
      <ToggleGroup type="single" rovingFocus={false} aria-label="G">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
      </ToggleGroup>,
    );
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(item('A')).toHaveFocus();
    await user.tab();
    expect(item('B')).toHaveFocus();
  });
  it('forwards refs', () => {
    const g = createRef<HTMLDivElement>(),
      i = createRef<HTMLButtonElement>();
    render(
      <ToggleGroup ref={g} type="single" aria-label="G">
        <ToggleGroupItem ref={i} value="a">
          A
        </ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(g.current).toHaveClass('toggle-group');
    expect(i.current).toBe(item('A'));
  });
  it('turning rovingFocus off at runtime makes every item a Tab stop again', async () => {
    const user = userEvent.setup();
    const group = (rovingFocus: boolean) => (
      <ToggleGroup type="single" defaultValue="a" rovingFocus={rovingFocus} aria-label="G">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
        <ToggleGroupItem value="c">C</ToggleGroupItem>
      </ToggleGroup>
    );
    const {rerender} = render(group(true));
    rerender(group(false));
    for (const r of screen.getAllByRole('radio')) expect(r).not.toHaveAttribute('tabindex');
    await user.tab();
    await user.tab();
    expect(item('B')).toHaveFocus();
    await user.tab();
    expect(item('C')).toHaveFocus();
  });
});

describe('ToggleGroup names (ADR 0019)', () => {
  it('needs a group name, and a name on an item without text', () => {
    // @ts-expect-error a ToggleGroup needs aria-label or aria-labelledby
    expect(<ToggleGroup type="single" />).toBeTruthy();
    expect(
      <ToggleGroup type="multiple" aria-label="Style">
        <ToggleGroupItem value="b">B</ToggleGroupItem>
        <ToggleGroupItem value="i" aria-label="Italic">
          <svg aria-hidden />
        </ToggleGroupItem>
        {/* @ts-expect-error an icon-only item needs aria-label or aria-labelledby */}
        <ToggleGroupItem value="u">
          <svg aria-hidden />
        </ToggleGroupItem>
      </ToggleGroup>,
    ).toBeTruthy();
  });
});
