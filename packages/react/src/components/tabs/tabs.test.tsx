import {createRef, type ComponentProps} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Tabs, TabsContent, TabsList, TabsTrigger} from './tabs';

const ui = (onValueChange?: (v: string) => void) => (
  <Tabs defaultValue="a" onValueChange={onValueChange}>
    <TabsList aria-label="Demo">
      <TabsTrigger value="a">One</TabsTrigger>
      <TabsTrigger value="b">Two</TabsTrigger>
    </TabsList>
    <TabsContent value="a">Panel one</TabsContent>
    <TabsContent value="b">Panel two</TabsContent>
  </Tabs>
);

describe('Tabs', () => {
  it('shows the selected panel and switches on click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(ui(onChange));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel one');
    await user.click(screen.getByRole('tab', {name: 'Two'}));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel two');
    expect(onChange).toHaveBeenCalledWith('b');
  });
  it('moves with arrow keys', async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', {name: 'Two'})).toHaveFocus();
  });
  it('links tabs and panels for assistive tech', () => {
    render(ui());
    expect(screen.getByRole('tab', {name: 'One'})).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('One');
  });
  it('has no axe violations', async () => {
    const {container} = render(ui());
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Tabs keyboard, state and parts (Radix parity)', () => {
  const three = (props: Partial<ComponentProps<typeof Tabs>> = {}, list: {loop?: boolean} = {}) => (
    <Tabs defaultValue="a" {...props}>
      <TabsList aria-label="Demo" {...list}>
        <TabsTrigger value="a">One</TabsTrigger>
        <TabsTrigger value="b" disabled>
          Two
        </TabsTrigger>
        <TabsTrigger value="c">Three</TabsTrigger>
      </TabsList>
      <TabsContent value="a">Panel one</TabsContent>
      <TabsContent value="b">Panel two</TabsContent>
      <TabsContent value="c">Panel three</TabsContent>
    </Tabs>
  );
  const tab = (name: string) => screen.getByRole('tab', {name});

  it('selection follows focus by default, skips disabled tabs and wraps', async () => {
    const user = userEvent.setup();
    render(three());
    await user.tab();
    expect(tab('One')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tab('Three')).toHaveFocus();
    expect(tab('Three')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}');
    expect(tab('One')).toHaveFocus();
    await user.keyboard('{End}');
    expect(tab('Three')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tab('One')).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel one');
  });
  it('with activationMode="manual" arrows only move focus; Enter and Space select', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(three({activationMode: 'manual', onValueChange: onChange}));
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(tab('Three')).toHaveFocus();
    expect(tab('One')).toHaveAttribute('aria-selected', 'true');
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('c');
    expect(tab('Three')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowLeft} ');
    expect(onChange).toHaveBeenLastCalledWith('a');
  });
  it('without loop, stops at the ends', async () => {
    const user = userEvent.setup();
    render(three({}, {loop: false}));
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(tab('One')).toHaveFocus();
  });
  it('vertical tabs use ArrowUp/Down and say so', async () => {
    const user = userEvent.setup();
    render(three({orientation: 'vertical'}));
    expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(tab('One')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(tab('Three')).toHaveFocus();
  });
  it('in rtl, ArrowLeft goes to the next tab', async () => {
    const user = userEvent.setup();
    const {container} = render(three({dir: 'rtl'}));
    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl');
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(tab('Three')).toHaveFocus();
  });
  it('is one Tab stop: Tab goes from the selected tab to its panel', async () => {
    const user = userEvent.setup();
    render(three({defaultValue: 'c'}));
    await user.tab();
    expect(tab('Three')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('tabpanel')).toHaveFocus();
    await user.tab({shift: true});
    expect(tab('Three')).toHaveFocus();
  });
  it('is controlled by value and reports clicks; a disabled tab does nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const {rerender} = render(three({value: 'a', onValueChange: onChange}));
    await user.click(tab('Three'));
    expect(onChange).toHaveBeenCalledWith('c');
    expect(tab('One')).toHaveAttribute('aria-selected', 'true');
    rerender(three({value: 'c', onValueChange: onChange}));
    expect(tab('Three')).toHaveAttribute('aria-selected', 'true');
    await user.click(tab('Two'));
    expect(onChange).not.toHaveBeenCalledWith('b');
  });
  it('renders Radix state attributes and links each tab to its panel', () => {
    const {container} = render(three());
    expect(container.firstElementChild).toHaveAttribute('data-orientation', 'horizontal');
    expect(container.firstElementChild).toHaveAttribute('dir', 'ltr');
    expect(tab('One')).toHaveAttribute('data-state', 'active');
    expect(tab('Three')).toHaveAttribute('data-state', 'inactive');
    expect(tab('Two')).toHaveAttribute('data-disabled', '');
    expect(tab('One')).toHaveAttribute('data-orientation', 'horizontal');
    const panel = screen.getByRole('tabpanel');
    expect(panel.id).toBe(tab('One').getAttribute('aria-controls'));
    expect(panel).toHaveAttribute('aria-labelledby', tab('One').id);
    expect(panel).toHaveAttribute('tabindex', '0');
    expect(panel).toHaveAttribute('data-state', 'active');
    // Inactive panels stay in the DOM, hidden and empty, so aria-controls always points at an element.
    const hidden = container.querySelector(`#${CSS.escape(tab('Three').getAttribute('aria-controls')!)}`)!;
    expect(hidden).toHaveAttribute('hidden');
    expect(hidden).toBeEmptyDOMElement();
  });
  it('keeps an inactive panel mounted and visible with forceMount', () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Demo">
          <TabsTrigger value="a">One</TabsTrigger>
          <TabsTrigger value="b">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="b" forceMount>
          Panel two
        </TabsContent>
      </Tabs>,
    );
    const p = screen.getByText('Panel two');
    expect(p).not.toHaveAttribute('hidden');
    expect(p).toHaveAttribute('data-state', 'inactive');
  });
  it('forwards refs and supports asChild', () => {
    const refs = [
      createRef<HTMLDivElement>(),
      createRef<HTMLDivElement>(),
      createRef<HTMLButtonElement>(),
      createRef<HTMLDivElement>(),
    ] as const;
    render(
      <Tabs ref={refs[0]} defaultValue="a">
        <TabsList ref={refs[1]} aria-label="Demo">
          <TabsTrigger ref={refs[2]} value="a">
            One
          </TabsTrigger>
          <TabsTrigger value="b" asChild>
            <a href="#b">Two</a>
          </TabsTrigger>
        </TabsList>
        <TabsContent ref={refs[3]} value="a">
          Panel one
        </TabsContent>
      </Tabs>,
    );
    expect(refs[0].current).toHaveClass('tabs-root');
    expect(refs[1].current).toHaveAttribute('role', 'tablist');
    expect(refs[2].current).toBe(tab('One'));
    expect(refs[3].current).toBe(screen.getByRole('tabpanel'));
    expect(tab('Two').tagName).toBe('A');
    expect(tab('Two')).toHaveClass('tabs-trigger');
  });
  it('stays silent with asChild on an inactive panel', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Demo">
          <TabsTrigger value="a">One</TabsTrigger>
          <TabsTrigger value="b">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="a" asChild>
          <section>Panel one</section>
        </TabsContent>
        <TabsContent value="b" asChild>
          <section>Panel two</section>
        </TabsContent>
      </Tabs>,
    );
    expect(screen.getByRole('tabpanel').tagName).toBe('SECTION');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('TabsList name (ADR 0019)', () => {
  it('takes aria-labelledby, and the type needs a name', () => {
    render(
      <Tabs defaultValue="a">
        <h2 id="acct">Account</h2>
        <TabsList aria-labelledby="acct">
          <TabsTrigger value="a">One</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    expect(screen.getByRole('tablist', {name: 'Account'})).toBeTruthy();
    // @ts-expect-error a TabsList needs aria-label or aria-labelledby
    expect(<TabsList />).toBeTruthy();
  });
});
