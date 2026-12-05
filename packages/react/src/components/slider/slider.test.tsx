import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Slider} from './slider';

describe('Slider', () => {
  it('has a named thumb with value, min and max', () => {
    render(<Slider aria-label="Volume" defaultValue={60} />);
    const thumb = screen.getByRole('slider', {name: 'Volume'});
    expect(thumb).toHaveAttribute('aria-valuenow', '60');
    expect(thumb).toHaveAttribute('aria-valuemax', '100');
  });
  it('steps with arrow keys and reports changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={50} onValueChange={onChange} />);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith([51]);
    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith([0]);
  });
  it('renders two labelled thumbs for a range', () => {
    render(<Slider aria-label="Price" defaultValue={[20, 70]} />);
    expect(screen.getByRole('slider', {name: 'Price minimum'})).toHaveAttribute('aria-valuenow', '20');
    expect(screen.getByRole('slider', {name: 'Price maximum'})).toHaveAttribute('aria-valuenow', '70');
  });
  it('has no axe violations', async () => {
    const {container} = render(<Slider aria-label="Volume" defaultValue={30} />);
    expect(await axe(container)).toHaveNoViolations();
  });
  it('takes the range thumb words from labels', () => {
    render(<Slider aria-label="Preis" defaultValue={[10, 20]} labels={{minimum: 'Minimum', maximum: 'Maximum'}} />);
    expect(screen.getByRole('slider', {name: 'Preis Minimum'})).toBeInTheDocument();
    expect(screen.getByRole('slider', {name: 'Preis Maximum'})).toBeInTheDocument();
  });
});

describe('Slider name (ADR 0019)', () => {
  it('names one thumb from aria-labelledby', () => {
    render(
      <>
        <span id="vol">Volume</span>
        <Slider aria-labelledby="vol" defaultValue={5} />
      </>,
    );
    expect(screen.getByRole('slider', {name: 'Volume'})).toBeTruthy();
  });
  it('names each range thumb from aria-labelledby plus its word', () => {
    render(
      <>
        <span id="price">Price</span>
        <Slider aria-labelledby="price" defaultValue={[2, 8]} labels={{minimum: 'from', maximum: 'to'}} />
      </>,
    );
    expect(screen.getByRole('slider', {name: 'Price from'})).toBeTruthy();
    expect(screen.getByRole('slider', {name: 'Price to'})).toBeTruthy();
    // @ts-expect-error a Slider needs aria-label or aria-labelledby
    expect(<Slider defaultValue={5} />).toBeTruthy();
  });
});
