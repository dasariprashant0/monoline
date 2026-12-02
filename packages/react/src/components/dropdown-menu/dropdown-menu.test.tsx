import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu';

const ui = (onSelect?: () => void) => (
  <DropdownMenu>
    <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
    <DropdownMenuContent>
      <DropdownMenuItem onSelect={onSelect}>Rename</DropdownMenuItem>
      <DropdownMenuCheckboxItem checked>Pinned</DropdownMenuCheckboxItem>
      <DropdownMenuItem disabled>Locked</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

describe('DropdownMenu', () => {
  it('opens with the keyboard and lists menu items', async () => {
    const user = userEvent.setup();
    render(ui());
    screen.getByRole('button', {name: 'Actions'}).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem').length).toBe(2);
    expect(screen.getByRole('menuitemcheckbox', {name: /Pinned/})).toBeChecked();
  });
  it('selects an item and closes', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(ui(onSelect));
    await user.click(screen.getByRole('button', {name: 'Actions'}));
    await user.click(await screen.findByRole('menuitem', {name: 'Rename'}));
    expect(onSelect).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole('button', {name: 'Actions'});
    await user.click(trigger);
    await screen.findByRole('menu');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it('the trigger says it has a menu, whether it is open, and which menu it controls', async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole('button', {name: 'Actions'});
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
    await user.click(trigger);
    const menu = await screen.findByRole('menu', {name: 'Actions'});
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', menu.id);
  });
  it('arrow keys move between enabled items, skip disabled ones, and type-ahead reaches a checked item by its name', async () => {
    const user = userEvent.setup();
    render(ui());
    screen.getByRole('button', {name: 'Actions'}).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', {name: 'Rename'})).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemcheckbox', {name: 'Pinned'})).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemcheckbox', {name: 'Pinned'})).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitem', {name: 'Rename'})).toHaveFocus();
    await user.keyboard('p');
    expect(screen.getByRole('menuitemcheckbox', {name: 'Pinned'})).toHaveFocus();
  });
  it('ArrowUp on the trigger opens it on the last enabled item', async () => {
    const user = userEvent.setup();
    render(ui());
    screen.getByRole('button', {name: 'Actions'}).focus();
    await user.keyboard('{ArrowUp}');
    expect(await screen.findByRole('menuitemcheckbox', {name: 'Pinned'})).toHaveFocus();
  });
  it('Space toggles a checkbox item, reports the next state and closes', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>View</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked={false} onCheckedChange={onCheckedChange}>
            Wrap
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    screen.getByRole('button', {name: 'View'}).focus();
    await user.keyboard('{Enter}');
    const item = await screen.findByRole('menuitemcheckbox', {name: 'Wrap'});
    expect(item).toHaveAttribute('aria-checked', 'false');
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
  it('radio items expose the chosen one and report a new choice', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Sort</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="name" onValueChange={onValueChange}>
            <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="date">Date</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole('button', {name: 'Sort'}));
    expect(await screen.findByRole('menuitemradio', {name: 'Name'})).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('menuitemradio', {name: 'Date'})).toHaveAttribute('aria-checked', 'false');
    await user.click(screen.getByRole('menuitemradio', {name: 'Date'}));
    expect(onValueChange).toHaveBeenCalledWith('date');
  });
  it('has no axe violations when open', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole('button', {name: 'Actions'}));
    expect(await axe(await screen.findByRole('menu'))).toHaveNoViolations();
  });
});
