import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Button} from './button';

describe('Button', () => {
  it('renders a native button that defaults to type=button', () => {
    render(<Button>Save</Button>);
    const btn = screen.getByRole('button', {name: 'Save'});
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).toHaveClass('btn', 'btn-solid');
  });

  it('applies variant and size classes', () => {
    render(
      <Button variant="solid" size="sm">
        Go
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('btn-solid', 'btn-sm');
  });

  it('calls onClick, and not when disabled or loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const {rerender} = render(<Button onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    await user.click(screen.getByRole('button'));
    rerender(
      <Button onClick={onClick} loading>
        Go
      </Button>,
    );
    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('exposes the loading state to assistive tech and keeps the label', () => {
    render(<Button loading>Saving</Button>);
    const btn = screen.getByRole('button', {name: 'Saving'});
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });

  it('can render a link with button styles', () => {
    render(
      <Button asChild variant="solid">
        <a href="/docs">Docs</a>
      </Button>,
    );
    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link).toHaveClass('btn', 'btn-solid');
    expect(link).not.toHaveAttribute('type');
  });

  it('forwards its ref', () => {
    const ref = {current: null as HTMLButtonElement | null};
    render(<Button ref={ref}>Ref</Button>);
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it('activates with Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    screen.getByRole('button').focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('stays focusable while loading, but a loading submit button does not submit its form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: {preventDefault: () => void}) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading>
          Save
        </Button>
      </form>,
    );
    const btn = screen.getByRole('button', {name: 'Save'});
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(btn).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(btn);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a disabled link (asChild) leaves the tab order and ignores clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((e: {defaultPrevented: boolean}) => e.defaultPrevented);
    render(
      <div onClick={onClick}>
        <Button asChild disabled>
          <a href="#docs">Docs</a>
        </Button>
      </div>,
    );
    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');
    await user.click(link);
    expect(onClick).toHaveReturnedWith(true);
  });

  it('has no axe violations', async () => {
    const {container} = render(<Button>Accessible</Button>);
    expect(await axe(container)).toHaveNoViolations();
  });
});
