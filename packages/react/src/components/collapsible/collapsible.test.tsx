import {act, render, screen, waitFor} from '@testing-library/react';
import {createRef} from 'react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from './collapsible';

const ui = () => (
  <Collapsible>
    <CollapsibleTrigger>Details</CollapsibleTrigger>
    <CollapsibleContent>Hidden text</CollapsibleContent>
  </Collapsible>
);

describe('Collapsible', () => {
  it('is closed by default and toggles by click', async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole('button', {name: 'Details'});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Hidden text')).not.toBeVisible(); // kept in the DOM with hidden=until-found, so Find in page reaches it
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Hidden text')).toBeVisible();
  });
  it('toggles by keyboard', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByText('Hidden text')).toBeVisible();
    await user.keyboard(' ');
    expect(screen.getByText('Hidden text')).not.toBeVisible(); // kept in the DOM with hidden=until-found, so Find in page reaches it
  });
  it('opens when the browser finds its text (beforematch)', async () => {
    render(ui());
    act(() => {
      screen.getByText('Hidden text').dispatchEvent(new Event('beforematch'));
    });
    await waitFor(() => expect(screen.getByRole('button', {name: 'Details'})).toHaveAttribute('aria-expanded', 'true'));
  });
  it('can start open', () => {
    render(
      <Collapsible defaultOpen>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Shown</CollapsibleContent>
      </Collapsible>,
    );
    expect(screen.getByText('Shown')).toBeVisible();
  });
  it('has no axe violations', async () => {
    const {container} = render(
      <Collapsible defaultOpen>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Shown</CollapsibleContent>
      </Collapsible>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

// M3: written against the Radix version first; they pin what an own version must keep (ADR 0021).
describe('Collapsible contract (M3)', () => {
  const noUntilFound = (run: () => void) => {
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>,
      d = Object.getOwnPropertyDescriptor(proto, 'onbeforematch');
    delete proto.onbeforematch;
    try {
      run();
    } finally {
      if (d) Object.defineProperty(proto, 'onbeforematch', d);
    }
  };
  it('writes data-state and data-disabled on every part, and aria-controls only while open', async () => {
    const user = userEvent.setup();
    const {container} = render(
      <Collapsible data-testid="root">
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent data-testid="content">Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    const root = screen.getByTestId('root'),
      trigger = screen.getByRole('button', {name: 'Details'});
    expect(root).toHaveAttribute('data-state', 'closed');
    expect(root).not.toHaveAttribute('data-disabled');
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(trigger).not.toHaveAttribute('aria-controls');
    await user.click(trigger);
    const content = screen.getByTestId('content');
    expect(root).toHaveAttribute('data-state', 'open');
    expect(trigger).toHaveAttribute('data-state', 'open');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('collapsible-content');
    expect(trigger.getAttribute('aria-controls')).toBe(content.id);
    expect(container.querySelectorAll('[id]')).toHaveLength(1);
  });
  it('is controlled with open and onOpenChange', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const {rerender} = render(
      <Collapsible open={false} onOpenChange={onOpenChange}>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    const trigger = screen.getByRole('button', {name: 'Details'});
    await user.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    rerender(
      <Collapsible open onOpenChange={onOpenChange}>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
  it('reports uncontrolled changes through onOpenChange', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Collapsible defaultOpen onOpenChange={onOpenChange}>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    await user.click(screen.getByRole('button', {name: 'Details'}));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });
  it('disabled: the trigger is disabled, does not toggle, and every part has data-disabled', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Collapsible disabled onOpenChange={onOpenChange} data-testid="root">
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    const trigger = screen.getByRole('button', {name: 'Details'});
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute('data-disabled', '');
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled', '');
    await user.click(trigger);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
  it('a trigger onClick that calls preventDefault() stops the toggle', async () => {
    const user = userEvent.setup();
    render(
      <Collapsible>
        <CollapsibleTrigger onClick={(e) => e.preventDefault()}>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    await user.click(screen.getByRole('button', {name: 'Details'}));
    expect(screen.getByRole('button', {name: 'Details'})).toHaveAttribute('aria-expanded', 'false');
  });
  it('asChild renders the trigger and the root as your element', async () => {
    const user = userEvent.setup();
    render(
      <Collapsible asChild>
        <section data-testid="root">
          <CollapsibleTrigger asChild>
            <a href="#more">More</a>
          </CollapsibleTrigger>
          <CollapsibleContent>Hidden text</CollapsibleContent>
        </section>
      </Collapsible>,
    );
    const link = screen.getByRole('link', {name: 'More'});
    expect(link).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('root').tagName).toBe('SECTION');
    await user.click(link);
    expect(link).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('root')).toHaveAttribute('data-state', 'open');
  });
  it('forwards refs to the root div, the trigger button and the content div', () => {
    const root = createRef<HTMLDivElement>(),
      trigger = createRef<HTMLButtonElement>(),
      content = createRef<HTMLDivElement>();
    render(
      <Collapsible ref={root} defaultOpen>
        <CollapsibleTrigger ref={trigger}>Details</CollapsibleTrigger>
        <CollapsibleContent ref={content}>Shown</CollapsibleContent>
      </Collapsible>,
    );
    expect(root.current).toBeInstanceOf(HTMLDivElement);
    expect(trigger.current).toBeInstanceOf(HTMLButtonElement);
    expect(content.current).toHaveTextContent('Shown');
  });
  it('without hidden=until-found: closed content unmounts, and forceMount keeps it mounted', () => {
    noUntilFound(() => {
      const {unmount} = render(ui());
      expect(screen.queryByText('Hidden text')).not.toBeInTheDocument();
      unmount();
      render(
        <Collapsible>
          <CollapsibleTrigger>Details</CollapsibleTrigger>
          <CollapsibleContent forceMount>Kept</CollapsibleContent>
        </Collapsible>,
      );
      expect(screen.getByText('Kept')).toHaveAttribute('data-state', 'closed');
    });
  });
});
