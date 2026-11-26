import {act, render, screen, waitFor} from '@testing-library/react';
import {DirectionProvider} from '../direction-provider';
import {axe} from '../../test/axe';
import {ScrollArea} from './scroll-area';
import {createRef} from 'react';
import userEvent from '@testing-library/user-event';

describe('ScrollArea', () => {
  it('renders children in a focusable viewport', () => {
    render(
      <ScrollArea style={{height: 40}} viewportProps={{'aria-label': 'Log'}}>
        <p>line</p>
      </ScrollArea>,
    );
    const vp = screen.getByLabelText('Log');
    expect(vp).toHaveAttribute('tabindex', '0');
    expect(vp).toHaveTextContent('line');
  });
  it('forwards ref and className', () => {
    const ref = {current: null as HTMLDivElement | null};
    render(
      <ScrollArea ref={ref} className="x">
        a
      </ScrollArea>,
    );
    expect(ref.current).toHaveClass('scroll-area', 'x');
  });
  it('puts the content in a keyboard-focusable viewport', async () => {
    const user = userEvent.setup();
    render(
      <ScrollArea>
        <p>Long content</p>
      </ScrollArea>,
    );
    await user.tab();
    expect(screen.getByText('Long content').closest('.scroll-viewport')).toHaveFocus();
  });
  it('passes viewportProps (name, role) to the viewport and lets them override tabIndex', () => {
    render(<ScrollArea viewportProps={{'aria-label': 'Log', role: 'region', tabIndex: -1}}>x</ScrollArea>);
    const vp = screen.getByRole('region', {name: 'Log'});
    expect(vp).toHaveClass('scroll-viewport');
    expect(vp).toHaveAttribute('tabindex', '-1');
  });
  it('uses a plain root with the base class, merges className and spreads props', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <ScrollArea ref={ref} className="mine" data-testid="r" style={{height: 100}}>
        x
      </ScrollArea>,
    );
    expect(ref.current).toBe(screen.getByTestId('r'));
    expect(ref.current).toHaveClass('scroll-area', 'mine');
    expect(ref.current!.style.height).toBe('100px');
  });
  it('renders content in the DOM even when it overflows or is empty', () => {
    render(
      <ScrollArea>
        <div style={{height: 5000}}>tall</div>
      </ScrollArea>,
    );
    expect(screen.getByText('tall')).toBeInTheDocument();
    render(<ScrollArea viewportProps={{'data-testid': 'vp'} as never} />);
    expect(screen.getByTestId('vp')).toHaveTextContent('');
  });
  it('scrollbars only mount when content overflows (Radix type=hover default) and accept each orientation without crashing', () => {
    for (const orientation of ['vertical', 'horizontal', 'both'] as const) {
      const {unmount} = render(
        <ScrollArea orientation={orientation} type="always">
          x
        </ScrollArea>,
      );
      const bars = document.querySelectorAll('.scroll-bar');
      expect(bars.length).toBe(orientation === 'both' ? 2 : 1);
      const dirs = [...bars].map((b) => b.getAttribute('data-orientation'));
      if (orientation === 'both') expect(dirs.sort()).toEqual(['horizontal', 'vertical']);
      else expect(dirs).toEqual([orientation]);
      unmount();
    }
  });
  it('has no axe violations', async () => {
    const {container} = render(
      <ScrollArea viewportProps={{'aria-label': 'Log'}}>
        <p>line</p>
      </ScrollArea>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

// M3: written against the Radix version first; they pin what an own version must keep (ADR 0021). Layout-dependent
// behaviour (thumb size and position, hover and auto visibility, dragging, wheel) is in scripts/e2e/tests/disclosure.test.ts.
describe('ScrollArea contract (M3)', () => {
  const viewport = () => document.querySelector<HTMLElement>('.scroll-viewport')!;
  it('root: relative, corner variables, dir from the prop or DirectionProvider', () => {
    const {unmount} = render(<ScrollArea data-testid="r">x</ScrollArea>);
    const r = screen.getByTestId('r');
    expect(r.style.position).toBe('relative');
    expect(r.style.getPropertyValue('--radix-scroll-area-corner-width')).toBe('0px');
    expect(r.style.getPropertyValue('--radix-scroll-area-corner-height')).toBe('0px');
    expect(r).toHaveAttribute('dir', 'ltr');
    unmount();
    render(
      <DirectionProvider dir="rtl">
        <ScrollArea data-testid="r">x</ScrollArea>
      </DirectionProvider>,
    );
    expect(screen.getByTestId('r')).toHaveAttribute('dir', 'rtl');
  });
  it('viewport: hides native scrollbars, scrolls only on axes with a scrollbar, wraps content in a table box', () => {
    for (const [orientation, x, y] of [
      ['vertical', 'hidden', 'scroll'],
      ['horizontal', 'scroll', 'hidden'],
      ['both', 'scroll', 'scroll'],
    ] as const) {
      const {unmount} = render(
        <ScrollArea orientation={orientation} viewportProps={{nonce: 'n1'}}>
          <p>content</p>
        </ScrollArea>,
      );
      const vp = viewport();
      expect(vp).toHaveAttribute('data-radix-scroll-area-viewport', '');
      expect([vp.style.overflowX, vp.style.overflowY]).toEqual([x, y]);
      const box = screen.getByText('content').parentElement!;
      expect(box.parentElement).toBe(vp);
      expect([box.style.display, box.style.minWidth]).toEqual(['table', '100%']);
      const style = vp.previousElementSibling as HTMLStyleElement;
      expect(style.tagName).toBe('STYLE');
      expect(style.nonce || style.getAttribute('nonce')).toBe('n1');
      expect(style.textContent).toContain('[data-radix-scroll-area-viewport]{scrollbar-width:none');
      unmount();
    }
  });
  it('type="always": each bar is absolute, visible and carries data-orientation; no thumb while nothing overflows', () => {
    render(
      <ScrollArea type="always" orientation="both">
        x
      </ScrollArea>,
    );
    const bars = [...document.querySelectorAll<HTMLElement>('.scroll-bar')];
    expect(bars.map((b) => [b.dataset.orientation, b.dataset.state, b.style.position])).toEqual([
      ['vertical', 'visible', 'absolute'],
      ['horizontal', 'visible', 'absolute'],
    ]);
    expect(document.querySelector('.scroll-thumb')).toBeNull();
  });
  it('type="scroll": the bar shows while scrolling and hides scrollHideDelay after it stops', async () => {
    render(
      <ScrollArea type="scroll" scrollHideDelay={50}>
        x
      </ScrollArea>,
    );
    expect(document.querySelector('.scroll-bar')).toBeNull();
    const vp = viewport();
    act(() => {
      vp.scrollTop = 10;
      vp.dispatchEvent(new Event('scroll'));
    });
    expect(document.querySelector('.scroll-bar')).toHaveAttribute('data-state', 'visible');
    await waitFor(() => expect(document.querySelector('.scroll-bar')).toBeNull(), {timeout: 1000});
  });
  it('viewportProps.asChild renders the viewport as your element', () => {
    render(
      <ScrollArea viewportProps={{asChild: true, 'aria-label': 'Log'}}>
        <section>
          <p>line</p>
        </section>
      </ScrollArea>,
    );
    const vp = screen.getByLabelText('Log');
    expect(vp.tagName).toBe('SECTION');
    expect(vp).toHaveClass('scroll-viewport');
    expect(vp).toHaveAttribute('data-radix-scroll-area-viewport');
    expect(screen.getByText('line')).toBeInTheDocument();
  });
});
