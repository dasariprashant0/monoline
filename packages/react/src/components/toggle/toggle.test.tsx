import {createRef} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Toggle} from './toggle';

describe('Toggle', () => {
  it('toggles aria-pressed and reports it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Toggle onPressedChange={onChange}>Bold</Toggle>);
    const t = screen.getByRole('button', {name: 'Bold'});
    expect(t).toHaveAttribute('aria-pressed', 'false');
    await user.click(t);
    expect(t).toHaveAttribute('aria-pressed', 'true');
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('has no axe violations', async () => {
    const {container} = render(<Toggle>Bold</Toggle>);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Toggle (Radix parity)', () => {
  it('renders data-state, honours defaultPressed and disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <Toggle defaultPressed>On</Toggle>
        <Toggle disabled onPressedChange={onChange}>
          Off
        </Toggle>
      </>,
    );
    expect(screen.getByRole('button', {name: 'On'})).toHaveAttribute('data-state', 'on');
    const off = screen.getByRole('button', {name: 'Off'});
    expect(off).toHaveAttribute('data-state', 'off');
    expect(off).toHaveAttribute('data-disabled', '');
    await user.click(off);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('is controlled by pressed, toggles with Space and Enter, and a consumer preventDefault stops it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const {rerender} = render(
      <Toggle pressed={false} onPressedChange={onChange}>
        Bold
      </Toggle>,
    );
    const t = screen.getByRole('button', {name: 'Bold'});
    t.focus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(t).toHaveAttribute('aria-pressed', 'false');
    rerender(
      <Toggle pressed onPressedChange={onChange}>
        Bold
      </Toggle>,
    );
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(false);
    rerender(
      <Toggle onPressedChange={onChange} onClick={(e) => e.preventDefault()}>
        Bold
      </Toggle>,
    );
    onChange.mockClear();
    await user.click(t);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('forwards the ref and supports asChild', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <>
        <Toggle ref={ref}>A</Toggle>
        <Toggle asChild defaultPressed>
          <span>B</span>
        </Toggle>
      </>,
    );
    expect(ref.current).toBe(screen.getByRole('button', {name: 'A'}));
    const b = screen.getByText('B');
    expect(b).toHaveAttribute('aria-pressed', 'true');
    expect(b).toHaveClass('toggle');
  });
});

describe('Toggle name (ADR 0019)', () => {
  it('is named by its text; an icon-only toggle needs aria-label or aria-labelledby', () => {
    expect(<Toggle>Bold</Toggle>).toBeTruthy();
    expect(
      <Toggle aria-label="Bold">
        <svg aria-hidden />
      </Toggle>,
    ).toBeTruthy();
    expect(
      // @ts-expect-error an icon-only toggle needs a name
      <Toggle>
        <svg aria-hidden />
      </Toggle>,
    ).toBeTruthy();
  });
});
