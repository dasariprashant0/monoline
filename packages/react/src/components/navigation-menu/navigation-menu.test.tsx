import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from './navigation-menu';

const ui = () => (
  <NavigationMenu aria-label="Main">
    <NavigationMenuList>
      <NavigationMenuItem>
        <NavigationMenuLink href="/" active>
          Home
        </NavigationMenuLink>
      </NavigationMenuItem>
      <NavigationMenuItem>
        <NavigationMenuTrigger>Products</NavigationMenuTrigger>
        <NavigationMenuContent>
          <NavigationMenuLink href="/ui">UI kit</NavigationMenuLink>
        </NavigationMenuContent>
      </NavigationMenuItem>
    </NavigationMenuList>
  </NavigationMenu>
);

describe('NavigationMenu', () => {
  beforeAll(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never;
  });
  it('is a named navigation landmark with links', () => {
    render(ui());
    expect(screen.getByRole('navigation', {name: 'Main'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Home'})).toHaveAttribute('aria-current', 'page');
  });
  it('opens a panel from the trigger', async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole('button', {name: /Products/});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByRole('link', {name: 'UI kit'})).toBeInTheDocument();
  });
  it('closes the panel with Escape', async () => {
    const user = userEvent.setup();
    render(ui());
    // Opened by keyboard: a mouse click's pointermove also starts Radix's 200 ms hover-open timer, which Escape does not
    // clear, so a slow run that presses Escape just before 200 ms saw the panel reopen (the M2 flake; ADR 0021).
    screen.getByRole('button', {name: /Products/}).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('link', {name: 'UI kit'});
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', {name: /Products/})).toHaveAttribute('aria-expanded', 'false');
  });
  // Known Radix bug, kept as the first test for the planned own NavigationMenu (ADR 0021, migration plan "replace").
  it.todo('stays closed after a pointer click then Escape within 200 ms (Radix hover-open timer reopens it)');
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});
