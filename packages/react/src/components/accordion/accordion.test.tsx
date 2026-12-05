import {act, render, screen, waitFor} from '@testing-library/react';
import {createRef} from 'react';
import {DirectionProvider} from '../direction-provider';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Accordion, AccordionContent, AccordionItem, AccordionTrigger} from './accordion';

const ui = () => (
  <Accordion type="single" collapsible>
    <AccordionItem value="a">
      <AccordionTrigger>One</AccordionTrigger>
      <AccordionContent>Body one</AccordionContent>
    </AccordionItem>
    <AccordionItem value="b">
      <AccordionTrigger>Two</AccordionTrigger>
      <AccordionContent>Body two</AccordionContent>
    </AccordionItem>
  </Accordion>
);

describe('Accordion', () => {
  it('expands and collapses an item with aria-expanded', async () => {
    const user = userEvent.setup();
    render(ui());
    const one = screen.getByRole('button', {name: 'One'});
    expect(one).toHaveAttribute('aria-expanded', 'false');
    await user.click(one);
    expect(one).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Body one')).toBeVisible();
    await user.click(one);
    expect(one).toHaveAttribute('aria-expanded', 'false');
  });
  it('single mode closes the other item', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByRole('button', {name: 'One'}));
    await user.click(screen.getByRole('button', {name: 'Two'}));
    expect(screen.getByRole('button', {name: 'One'})).toHaveAttribute('aria-expanded', 'false');
  });
  it('moves between triggers with arrow keys', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', {name: 'Two'})).toHaveFocus();
  });
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Accordion find in page (M2)', () => {
  it('keeps closed content findable and opens on beforematch where hidden=until-found exists', async () => {
    render(ui());
    const panel = (await screen.findByText('Body one')).closest('.acc-content')!;
    expect(panel).toHaveAttribute('hidden', 'until-found');
    act(() => {
      panel.dispatchEvent(new Event('beforematch'));
    });
    await waitFor(() => expect(screen.getByRole('button', {name: 'One'})).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(panel).not.toHaveAttribute('hidden'));
  });
  it('hides the panel again when the trigger click is refused (disabled item), so the DOM matches data-state', async () => {
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="a" disabled>
          <AccordionTrigger>One</AccordionTrigger>
          <AccordionContent>Body one</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const panel = (await screen.findByText('Body one')).closest('.acc-content')!;
    act(() => {
      panel.dispatchEvent(new Event('beforematch'));
      panel.removeAttribute('hidden');
    }); // the browser reveals the panel after the event
    await waitFor(() => expect(panel).toHaveAttribute('hidden', 'until-found'));
    expect(panel).toHaveAttribute('data-state', 'closed');
    expect(screen.getByRole('button', {name: 'One'})).toHaveAttribute('aria-expanded', 'false');
  });
  it('hides the panel again when a controlled accordion refuses the change', async () => {
    render(
      <Accordion type="single" collapsible value="" onValueChange={() => {}}>
        <AccordionItem value="a">
          <AccordionTrigger>One</AccordionTrigger>
          <AccordionContent>Body one</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const panel = (await screen.findByText('Body one')).closest('.acc-content')!;
    act(() => {
      panel.dispatchEvent(new Event('beforematch'));
      panel.removeAttribute('hidden');
    });
    await waitFor(() => expect(panel).toHaveAttribute('hidden', 'until-found'));
    expect(screen.getByRole('button', {name: 'One'})).toHaveAttribute('aria-expanded', 'false');
  });
  it('unmounts closed content where the browser lacks hidden=until-found (fallback)', () => {
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>,
      d = Object.getOwnPropertyDescriptor(proto, 'onbeforematch');
    delete proto.onbeforematch;
    try {
      render(ui());
      expect(screen.queryByText('Body one')).not.toBeInTheDocument();
    } finally {
      if (d) Object.defineProperty(proto, 'onbeforematch', d);
    }
  });
});

// M3: written against the Radix version first; they pin what an own version must keep (ADR 0021).
describe('Accordion contract (M3)', () => {
  const three = (props: Record<string, unknown> = {}, b: Record<string, unknown> = {}) => (
    <Accordion type="single" collapsible {...(props as object)}>
      <AccordionItem value="a">
        <AccordionTrigger>One</AccordionTrigger>
        <AccordionContent>Body one</AccordionContent>
      </AccordionItem>
      <AccordionItem value="b" {...(b as object)}>
        <AccordionTrigger>Two</AccordionTrigger>
        <AccordionContent>Body two</AccordionContent>
      </AccordionItem>
      <AccordionItem value="c">
        <AccordionTrigger>Three</AccordionTrigger>
        <AccordionContent>Body three</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
  const btn = (name: string) => screen.getByRole('button', {name});

  it('renders the Radix parts: h3 header, trigger id named by the region, data-state and data-orientation', async () => {
    const user = userEvent.setup();
    const {container} = render(three({'data-testid': 'root'}));
    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-orientation', 'vertical');
    const one = btn('One');
    const header = one.parentElement!;
    expect(header.tagName).toBe('H3');
    expect(header).toHaveClass('acc-header');
    expect(header).toHaveAttribute('data-state', 'closed');
    expect(header).toHaveAttribute('data-orientation', 'vertical');
    const item = header.parentElement!;
    expect(item).toHaveClass('acc-item');
    expect(item).toHaveAttribute('data-state', 'closed');
    expect(item).toHaveAttribute('data-orientation', 'vertical');
    expect(one).toHaveClass('acc-trigger');
    expect(one).toHaveAttribute('data-orientation', 'vertical');
    expect(one).not.toHaveAttribute('aria-controls');
    await user.click(one);
    const region = screen.getByRole('region', {name: 'One'});
    expect(region).toHaveClass('acc-content');
    expect(region).toHaveAttribute('data-state', 'open');
    expect(region).toHaveAttribute('data-orientation', 'vertical');
    expect(region.firstElementChild).toHaveClass('acc-body');
    expect(one.getAttribute('aria-controls')).toBe(region.id);
    expect(header).toHaveAttribute('data-state', 'open');
    expect(item).toHaveAttribute('data-state', 'open');
    expect(container.querySelector('[data-state="open"].acc-trigger')).toBe(one);
  });
  it('every trigger is its own Tab stop', async () => {
    const user = userEvent.setup();
    render(three());
    await user.tab();
    expect(btn('One')).toHaveFocus();
    await user.tab();
    expect(btn('Two')).toHaveFocus();
    await user.tab();
    expect(btn('Three')).toHaveFocus();
  });
  it('arrows wrap; Home and End jump; disabled items are skipped', async () => {
    const user = userEvent.setup();
    render(three({}, {disabled: true}));
    btn('One').focus();
    await user.keyboard('{ArrowDown}');
    expect(btn('Three')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(btn('One')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(btn('Three')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(btn('One')).toHaveFocus();
    await user.keyboard('{End}');
    expect(btn('Three')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(btn('Three')).toHaveFocus();
    expect(btn('Two')).toBeDisabled();
    expect(btn('Two')).toHaveAttribute('data-disabled', '');
  });
  it('horizontal uses Left and Right only, flipped in RTL', async () => {
    const user = userEvent.setup();
    const {unmount} = render(three({orientation: 'horizontal'}));
    btn('One').focus();
    await user.keyboard('{ArrowDown}');
    expect(btn('One')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(btn('Two')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('One')).toHaveFocus();
    unmount();
    render(three({orientation: 'horizontal', dir: 'rtl'}));
    btn('One').focus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('Two')).toHaveFocus();
  });
  it('reads the direction from DirectionProvider', async () => {
    const user = userEvent.setup();
    render(<DirectionProvider dir="rtl">{three({orientation: 'horizontal'})}</DirectionProvider>);
    btn('One').focus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('Two')).toHaveFocus();
  });
  it('multiple keeps several items open and reports arrays', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Accordion type="multiple" defaultValue={['a']} onValueChange={onValueChange}>
        <AccordionItem value="a">
          <AccordionTrigger>One</AccordionTrigger>
          <AccordionContent>Body one</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Two</AccordionTrigger>
          <AccordionContent>Body two</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    expect(btn('One')).toHaveAttribute('aria-expanded', 'true');
    await user.click(btn('Two'));
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b']);
    expect(btn('One')).toHaveAttribute('aria-expanded', 'true');
    expect(btn('Two')).toHaveAttribute('aria-expanded', 'true');
    await user.click(btn('One'));
    expect(onValueChange).toHaveBeenLastCalledWith(['b']);
  });
  it('single without collapsible keeps the open item open and marks its trigger aria-disabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Accordion type="single" defaultValue="a" onValueChange={onValueChange}>
        <AccordionItem value="a">
          <AccordionTrigger>One</AccordionTrigger>
          <AccordionContent>Body one</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Two</AccordionTrigger>
          <AccordionContent>Body two</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    expect(btn('One')).toHaveAttribute('aria-disabled', 'true');
    expect(btn('Two')).not.toHaveAttribute('aria-disabled');
    await user.click(btn('One'));
    expect(btn('One')).toHaveAttribute('aria-expanded', 'true');
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(btn('Two'));
    expect(onValueChange).toHaveBeenLastCalledWith('b');
    expect(btn('One')).not.toHaveAttribute('aria-disabled');
  });
  it('single controlled: reports the clicked value, and an empty string when collapsing', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const {rerender} = render(three({value: '', onValueChange}));
    await user.click(btn('Two'));
    expect(onValueChange).toHaveBeenLastCalledWith('b');
    expect(btn('Two')).toHaveAttribute('aria-expanded', 'false');
    rerender(three({value: 'b', onValueChange}));
    expect(btn('Two')).toHaveAttribute('aria-expanded', 'true');
    await user.click(btn('Two'));
    expect(onValueChange).toHaveBeenLastCalledWith('');
  });
  it('disabled root disables every trigger', () => {
    render(three({disabled: true}));
    for (const n of ['One', 'Two', 'Three']) expect(btn(n)).toBeDisabled();
  });
  it('a nested accordion keeps its arrow keys to itself', async () => {
    const user = userEvent.setup();
    render(
      <Accordion type="single" defaultValue="a">
        <AccordionItem value="a">
          <AccordionTrigger>Outer one</AccordionTrigger>
          <AccordionContent>
            <Accordion type="single">
              <AccordionItem value="x">
                <AccordionTrigger>Inner one</AccordionTrigger>
                <AccordionContent>x</AccordionContent>
              </AccordionItem>
              <AccordionItem value="y">
                <AccordionTrigger>Inner two</AccordionTrigger>
                <AccordionContent>y</AccordionContent>
              </AccordionItem>
            </Accordion>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Outer two</AccordionTrigger>
          <AccordionContent>b</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    btn('Outer one').focus();
    await user.keyboard('{ArrowDown}');
    expect(btn('Outer two')).toHaveFocus();
    btn('Inner one').focus();
    await user.keyboard('{ArrowDown}');
    expect(btn('Inner two')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(btn('Inner one')).toHaveFocus();
  });
  it('forwards refs and supports asChild on the trigger', async () => {
    const user = userEvent.setup();
    const root = createRef<HTMLDivElement>(),
      item = createRef<HTMLDivElement>(),
      trigger = createRef<HTMLButtonElement>(),
      content = createRef<HTMLDivElement>();
    render(
      <Accordion type="single" collapsible ref={root} defaultValue="a">
        <AccordionItem value="a" ref={item}>
          <AccordionTrigger ref={trigger}>One</AccordionTrigger>
          <AccordionContent ref={content}>Body one</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger asChild>
            <span role="button" tabIndex={0}>
              Two
            </span>
          </AccordionTrigger>
          <AccordionContent>Body two</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    expect(root.current).toBeInstanceOf(HTMLDivElement);
    expect(item.current).toHaveClass('acc-item');
    expect(trigger.current).toBeInstanceOf(HTMLButtonElement);
    expect(content.current).toHaveClass('acc-content');
    const two = btn('Two');
    expect(two.tagName).toBe('SPAN');
    await user.click(two);
    expect(two).toHaveAttribute('aria-expanded', 'true');
  });
});
