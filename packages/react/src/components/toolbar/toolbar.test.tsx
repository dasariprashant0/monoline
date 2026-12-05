import {createRef} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Toolbar, ToolbarButton, ToolbarLink, ToolbarSeparator} from './toolbar';

const ui = () => (
  <Toolbar aria-label="Format">
    <ToolbarButton>Bold</ToolbarButton>
    <ToolbarButton>Italic</ToolbarButton>
    <ToolbarSeparator />
    <ToolbarButton>Link</ToolbarButton>
  </Toolbar>
);

describe('Toolbar', () => {
  it('is a named toolbar with buttons', () => {
    render(ui());
    expect(screen.getByRole('toolbar', {name: 'Format'})).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
  it('uses one tab stop and arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>before</button>
        {ui()}
        <button>after</button>
      </>,
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', {name: 'Bold'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Italic'})).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', {name: 'after'})).toHaveFocus();
  });
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Toolbar (Radix parity)', () => {
  const b = (name: string) => screen.getByRole('button', {name});
  it('skips disabled controls, wraps, jumps with Home/End and includes links', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar aria-label="Format">
        <ToolbarButton>Bold</ToolbarButton>
        <ToolbarButton disabled>Italic</ToolbarButton>
        <ToolbarLink href="#help">Help</ToolbarLink>
      </Toolbar>,
    );
    await user.tab();
    expect(b('Bold')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('link', {name: 'Help'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(b('Bold')).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('link', {name: 'Help'})).toHaveFocus();
    await user.keyboard('{Home}');
    expect(b('Bold')).toHaveFocus();
  });
  it('Space on a link clicks it', async () => {
    const user = userEvent.setup();
    const click = vi.fn((e: {preventDefault: () => void}) => e.preventDefault());
    render(
      <Toolbar aria-label="Format">
        <ToolbarLink href="#help" onClick={click}>
          Help
        </ToolbarLink>
      </Toolbar>,
    );
    await user.tab();
    await user.keyboard(' ');
    expect(click).toHaveBeenCalledTimes(1);
  });
  it('vertical uses ArrowUp/Down and turns separators horizontal; rtl swaps Left/Right; loop={false} stops', async () => {
    const user = userEvent.setup();
    const {unmount} = render(
      <Toolbar aria-label="Format" orientation="vertical">
        <ToolbarButton>Bold</ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>Italic</ToolbarButton>
      </Toolbar>,
    );
    expect(screen.getByRole('toolbar')).toHaveAttribute('aria-orientation', 'vertical');
    const sep = screen.getByRole('separator');
    expect(sep).toHaveAttribute('data-orientation', 'horizontal');
    expect(sep).not.toHaveAttribute('aria-orientation');
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(b('Bold')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(b('Italic')).toHaveFocus();
    unmount();
    render(
      <Toolbar aria-label="Format" dir="rtl" loop={false}>
        <ToolbarButton>Bold</ToolbarButton>
        <ToolbarButton>Italic</ToolbarButton>
      </Toolbar>,
    );
    expect(screen.getByRole('toolbar')).toHaveAttribute('dir', 'rtl');
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(b('Italic')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(b('Italic')).toHaveFocus();
  });
  it('separators are vertical in a horizontal toolbar, or decorative', () => {
    render(
      <Toolbar aria-label="Format">
        <ToolbarButton>Bold</ToolbarButton>
        <ToolbarSeparator />
        <ToolbarSeparator decorative data-testid="d" />
      </Toolbar>,
    );
    const sep = screen.getByRole('separator');
    expect(sep).toHaveAttribute('aria-orientation', 'vertical');
    expect(sep).toHaveAttribute('data-orientation', 'vertical');
    expect(screen.getByTestId('d')).toHaveAttribute('role', 'none');
  });
  it('forwards refs and supports asChild', () => {
    const refs = [
      createRef<HTMLDivElement>(),
      createRef<HTMLButtonElement>(),
      createRef<HTMLAnchorElement>(),
      createRef<HTMLDivElement>(),
    ] as const;
    render(
      <Toolbar ref={refs[0]} aria-label="Format">
        <ToolbarButton ref={refs[1]}>Bold</ToolbarButton>
        <ToolbarLink ref={refs[2]} href="#h">
          Help
        </ToolbarLink>
        <ToolbarSeparator ref={refs[3]} />
        <ToolbarButton asChild>
          <a href="#x">Docs</a>
        </ToolbarButton>
      </Toolbar>,
    );
    expect(refs[0].current).toBe(screen.getByRole('toolbar'));
    expect(refs[1].current).toBe(b('Bold'));
    expect(refs[2].current).toBe(screen.getByRole('link', {name: 'Help'}));
    expect(refs[3].current).toBe(screen.getByRole('separator'));
    expect(screen.getByRole('link', {name: 'Docs'})).toHaveClass('toolbar-item');
  });
});

describe('Toolbar name (ADR 0019)', () => {
  it('takes aria-labelledby instead of aria-label, and the type needs one of them', () => {
    render(
      <>
        <h2 id="fmt">Formatting</h2>
        <Toolbar aria-labelledby="fmt">
          <ToolbarButton>Bold</ToolbarButton>
        </Toolbar>
      </>,
    );
    expect(screen.getByRole('toolbar', {name: 'Formatting'})).toBeTruthy();
    // @ts-expect-error a Toolbar needs aria-label or aria-labelledby
    expect(<Toolbar />).toBeTruthy();
  });
});
