import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRef, useState, type ReactNode} from 'react';
import {useRovingFocus, type RovingFocusOptions} from './roving-focus';

function Group({children, ...opts}: RovingFocusOptions & {children: ReactNode}) {
  return (
    <div role="toolbar" aria-label="g" {...useRovingFocus<HTMLDivElement>(opts)}>
      {children}
    </div>
  );
}
const Item = ({name, ...p}: {name: string; disabled?: boolean; 'data-state'?: string; onClick?: () => void}) => (
  <button type="button" data-roving-item="" {...p}>
    {name}
  </button>
);
const abc = (opts: RovingFocusOptions = {}) => (
  <>
    <button type="button">before</button>
    <Group {...opts}>
      <Item name="A" />
      <Item name="B" />
      <Item name="C" />
    </Group>
    <button type="button">after</button>
  </>
);
const btn = (name: string) => screen.getByRole('button', {name});

describe('useRovingFocus', () => {
  it('makes the group one Tab stop, the first item by default', async () => {
    const user = userEvent.setup();
    render(abc());
    expect([btn('A'), btn('B'), btn('C')].map((b) => b.tabIndex)).toEqual([0, -1, -1]);
    await user.tab();
    await user.tab();
    expect(btn('A')).toHaveFocus();
    await user.tab();
    expect(btn('after')).toHaveFocus();
  });
  it('moves with arrows, wraps with loop, jumps with Home/End and PageUp/PageDown', async () => {
    const user = userEvent.setup();
    render(abc({orientation: 'horizontal'}));
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('B')).toHaveFocus();
    expect(btn('B').tabIndex).toBe(0);
    expect(btn('A').tabIndex).toBe(-1);
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(btn('A')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('C')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(btn('A')).toHaveFocus();
    await user.keyboard('{End}');
    expect(btn('C')).toHaveFocus();
    await user.keyboard('{PageUp}');
    expect(btn('A')).toHaveFocus();
    await user.keyboard('{PageDown}');
    expect(btn('C')).toHaveFocus();
  });
  it('stops at the ends without loop', async () => {
    const user = userEvent.setup();
    render(abc({loop: false}));
    btn('C').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('C')).toHaveFocus();
    btn('A').focus();
    await user.keyboard('{ArrowUp}');
    expect(btn('A')).toHaveFocus();
  });
  it('honours orientation: horizontal ignores Up/Down, vertical ignores Left/Right, none takes both', async () => {
    const user = userEvent.setup();
    const {unmount} = render(abc({orientation: 'horizontal'}));
    btn('A').focus();
    await user.keyboard('{ArrowDown}');
    expect(btn('A')).toHaveFocus();
    unmount();
    const v = render(abc({orientation: 'vertical'}));
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('A')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(btn('B')).toHaveFocus();
    v.unmount();
    render(abc());
    btn('A').focus();
    await user.keyboard('{ArrowDown}{ArrowRight}');
    expect(btn('C')).toHaveFocus();
  });
  it('swaps Left and Right in rtl, from the option or the dir attribute', async () => {
    const user = userEvent.setup();
    const {unmount} = render(abc({dir: 'rtl'}));
    btn('A').focus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('B')).toHaveFocus();
    unmount();
    render(<div dir="rtl">{abc()}</div>);
    btn('A').focus();
    await user.keyboard('{ArrowLeft}');
    expect(btn('B')).toHaveFocus();
  });
  it('skips disabled items and leaves modified keys alone', async () => {
    const user = userEvent.setup();
    render(
      <Group>
        <Item name="A" disabled />
        <Item name="B" />
        <Item name="C" data-state="off" />
        <span data-roving-item="" data-disabled="" tabIndex={0}>
          D
        </span>
      </Group>,
    );
    expect(btn('B').tabIndex).toBe(0);
    expect(screen.getByText('D').tabIndex).toBe(-1);
    btn('B').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('C')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(btn('B')).toHaveFocus();
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(btn('B')).toHaveFocus();
  });
  it('enters on the active item and returns to it when focus leaves', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Group>
          <Item name="A" />
          <Item name="B" data-state="active" />
          <Item name="C" />
        </Group>
      </>,
    );
    expect(btn('B').tabIndex).toBe(0);
    await user.tab();
    await user.tab();
    expect(btn('B')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(btn('C').tabIndex).toBe(0);
    await user.tab({shift: true});
    expect(btn('before')).toHaveFocus();
    expect(btn('B').tabIndex).toBe(0);
  });
  it('remembers the last focused item when there is no active one', async () => {
    const user = userEvent.setup();
    render(abc());
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    await user.tab();
    expect(btn('after')).toHaveFocus();
    await user.tab({shift: true});
    expect(btn('B')).toHaveFocus();
  });
  it('clicks the item it moves to with select', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(
      <Group select>
        <Item name="A" />
        <Item name="B" onClick={click} />
      </Group>,
    );
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(click).toHaveBeenCalledTimes(1);
  });
  it('does nothing when not enabled', async () => {
    const user = userEvent.setup();
    render(abc({enabled: false}));
    expect(btn('B').hasAttribute('tabindex')).toBe(false);
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('A')).toHaveFocus();
  });
  it('keeps a nested group to itself', async () => {
    const user = userEvent.setup();
    render(
      <Group>
        <Item name="A" />
        <Group>
          <Item name="X" />
          <Item name="Y" />
        </Group>
        <Item name="B" />
      </Group>,
    );
    expect([btn('A'), btn('X'), btn('Y'), btn('B')].map((b) => b.tabIndex)).toEqual([0, 0, -1, -1]);
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('B')).toHaveFocus();
    btn('X').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('Y')).toHaveFocus();
  });
  it('runs the container handlers first and respects their preventDefault, and forwards the ref', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLDivElement>();
    function Vetoed() {
      const [n, setN] = useState(0);
      return (
        <div
          {...useRovingFocus<HTMLDivElement>({}, ref, {
            onKeyDown: (e) => {
              setN(n + 1);
              if (e.key === 'ArrowRight') e.preventDefault();
            },
          })}
        >
          <Item name="A" />
          <Item name={`B${n}`} />
        </div>
      );
    }
    render(<Vetoed />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    btn('A').focus();
    await user.keyboard('{ArrowRight}');
    expect(btn('A')).toHaveFocus();
    await user.keyboard('{End}');
    expect(btn('B2')).toHaveFocus();
  });
});
