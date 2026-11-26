import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {createRef} from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

const ui = () => (
  <Dialog>
    <DialogTrigger>Open</DialogTrigger>
    <DialogContent>
      <DialogTitle>Title</DialogTitle>
      <DialogDescription>Details</DialogDescription>
    </DialogContent>
  </Dialog>
);

describe('Dialog', () => {
  it('opens from the trigger as a named, described dialog', async () => {
    const user = userEvent.setup();
    render(ui());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Open'}));
    const dlg = await screen.findByRole('dialog');
    expect(dlg).toHaveAccessibleName('Title');
    expect(dlg).toHaveAccessibleDescription('Details');
  });
  it('reports itself as modal', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole('button', {name: 'Open'}));
    expect(await screen.findByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });
  it('closes with Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole('button', {name: 'Open'});
    await user.click(trigger);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it('closes with the Close button', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole('button', {name: 'Open'}));
    await user.click(await screen.findByRole('button', {name: 'Close'}));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('header and footer forward refs and merge className', () => {
    const h = createRef<HTMLDivElement>();
    const f = createRef<HTMLDivElement>();
    render(
      <>
        <DialogHeader ref={h} className="mine" />
        <DialogFooter ref={f} className="mine" />
      </>,
    );
    expect(h.current).toHaveClass('dialog-header', 'mine');
    expect(f.current).toHaveClass('dialog-footer', 'mine');
  });
  it('has no axe violations when open', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole('button', {name: 'Open'}));
    const dlg = await screen.findByRole('dialog');
    expect(await axe(dlg)).toHaveNoViolations();
  });
  it('has no dangling aria-labelledby when there is no title', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Plain">
          <p>body</p>
        </DialogContent>
      </Dialog>,
    );
    await user.click(screen.getByRole('button', {name: 'Open'}));
    expect(await screen.findByRole('dialog', {name: 'Plain'})).not.toHaveAttribute('aria-labelledby');
  });
  it('says which root is missing when a part is rendered outside it', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<DialogTrigger>Open</DialogTrigger>)).toThrow(/inside its root/);
    spy.mockRestore();
  });
});
