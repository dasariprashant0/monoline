import {act, render, screen} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import {axe} from '../../test/axe';
import {Avatar} from './avatar';
import {createRef} from 'react';

describe('Avatar', () => {
  it('shows initials as a named image when there is no src', () => {
    render(<Avatar name="Ada Lovelace" />);
    const el = screen.getByRole('img', {name: 'Ada Lovelace'});
    expect(el).toHaveTextContent('AL');
  });
  it('applies size and variant classes', () => {
    const {container} = render(<Avatar name="Alan Turing" size="lg" variant="line" />);
    expect(container.firstChild).toHaveClass('avatar', 'avatar-lg', 'avatar-line');
  });
  it('builds initials from the first two words, upper-cased', () => {
    const cases: Record<string, string> = {
      'ada lovelace': 'AL',
      Plato: 'P',
      'Jean Claude Van Damme': 'JC',
      '  spaced out  ': 'SO',
    };
    for (const [name, text] of Object.entries(cases)) {
      const {unmount} = render(<Avatar name={name} />);
      expect(screen.getByRole('img', {name: name.trim()})).toHaveTextContent(text);
      unmount();
    }
  });
  it('does not crash on an empty name and renders no initials', () => {
    const {container} = render(<Avatar name="" />);
    expect(container.firstChild).toBeInTheDocument();
    expect(container.querySelector('[role="img"]')).toBeEmptyDOMElement();
  });
  it('handles non-Latin and RTL names', () => {
    render(
      <>
        <Avatar name="محمد علي" />
        <Avatar name="山田 太郎" />
      </>,
    );
    expect(screen.getByRole('img', {name: 'محمد علي'})).toHaveTextContent('مع');
    expect(screen.getByRole('img', {name: '山田 太郎'})).toHaveTextContent('山太');
  });
  it('keeps the initials when the image has not loaded (src given, jsdom never loads it)', () => {
    render(<Avatar name="Grace Hopper" src="https://example.test/g.png" />);
    expect(screen.getByRole('img', {name: 'Grace Hopper'})).toHaveTextContent('GH');
  });
  it('defaults to md and solid: no modifier classes', () => {
    const {container} = render(<Avatar name="A B" />);
    expect((container.firstChild as HTMLElement).className).toBe('avatar');
  });
  it('applies size and variant independently', () => {
    const {container, rerender} = render(<Avatar name="A B" size="lg" />);
    expect(container.firstChild).toHaveClass('avatar-lg');
    expect(container.firstChild).not.toHaveClass('avatar-line');
    rerender(<Avatar name="A B" variant="line" />);
    expect(container.firstChild).toHaveClass('avatar-line');
    expect(container.firstChild).not.toHaveClass('avatar-lg');
  });
  it('forwards ref, merges className and passes other props', () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Avatar ref={ref} name="A B" className="mine" data-testid="av" title="hi" />);
    expect(ref.current).toBe(screen.getByTestId('av'));
    expect(ref.current).toHaveClass('avatar', 'mine');
    expect(ref.current).toHaveAttribute('title', 'hi');
  });
  describe('image loading', () => {
    // jsdom never loads images; this stand-in for window.Image lets a test say when one loads or fails.
    let made: FakeImage[] = [];
    class FakeImage extends EventTarget {
      complete = false;
      naturalWidth = 0;
      crossOrigin: string | null = null;
      referrerPolicy = '';
      #src = '';
      get src() {
        return this.#src;
      }
      set src(v: string) {
        this.#src = v;
        made.push(this);
      }
      finish(ok: boolean) {
        this.complete = true;
        this.naturalWidth = ok ? 10 : 0;
        this.dispatchEvent(new Event(ok ? 'load' : 'error'));
      }
    }
    const real = window.Image;
    beforeEach(() => {
      made = [];
      window.Image = FakeImage as unknown as typeof window.Image;
    });
    afterEach(() => {
      window.Image = real;
    });

    it('shows the image, named by name, once it loads, and drops the initials', () => {
      const {container} = render(<Avatar name="Grace Hopper" src="g.png" />);
      expect(container.querySelector('img')).toBeNull();
      act(() => made.at(-1)!.finish(true));
      const img = screen.getByRole('img', {name: 'Grace Hopper'});
      expect(img.tagName).toBe('IMG');
      expect(img).toHaveAttribute('src', 'g.png');
      expect(screen.queryByText('GH')).not.toBeInTheDocument();
    });
    it('keeps the initials when the image fails', () => {
      const {container} = render(<Avatar name="Grace Hopper" src="g.png" />);
      act(() => made.at(-1)!.finish(false));
      expect(container.querySelector('img')).toBeNull();
      expect(screen.getByRole('img', {name: 'Grace Hopper'})).toHaveTextContent('GH');
    });
    it('shows the initials again while a new src loads', () => {
      const {container, rerender} = render(<Avatar name="Grace Hopper" src="a.png" />);
      act(() => made.at(-1)!.finish(true));
      expect(container.querySelector('img')).toHaveAttribute('src', 'a.png');
      rerender(<Avatar name="Grace Hopper" src="b.png" />);
      expect(container.querySelector('img')).toBeNull();
      expect(screen.getByRole('img', {name: 'Grace Hopper'})).toHaveTextContent('GH');
      act(() => made.at(-1)!.finish(true));
      expect(container.querySelector('img')).toHaveAttribute('src', 'b.png');
    });
    it('shows a cached image without a flash of initials', () => {
      // a cached image is complete as soon as src is set
      window.Image = class extends FakeImage {
        override set src(v: string) {
          super.src = v;
          this.complete = true;
          this.naturalWidth = 10;
        }
        override get src() {
          return super.src;
        }
      } as unknown as typeof window.Image;
      const {container} = render(<Avatar name="Grace Hopper" src="c.png" />);
      expect(container.querySelector('img')).toHaveAttribute('src', 'c.png');
      expect(screen.queryByText('GH')).not.toBeInTheDocument();
    });
  });
  it('renders the initials and no image on the server', () => {
    const html = renderToString(<Avatar name="Grace Hopper" src="g.png" />);
    expect(html).not.toContain('<img');
    expect(html).toContain('GH');
  });
  it('has no axe violations', async () => {
    const {container} = render(<Avatar name="Ada Lovelace" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
