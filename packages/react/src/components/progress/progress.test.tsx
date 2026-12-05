import {render, screen} from '@testing-library/react';
import {axe} from '../../test/axe';
import {Progress} from './progress';
import {createRef} from 'react';

describe('Progress', () => {
  it('exposes value, min and max', () => {
    render(<Progress aria-label="Upload" value={62} />);
    const bar = screen.getByRole('progressbar', {name: 'Upload'});
    expect(bar).toHaveAttribute('aria-valuenow', '62');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
  });
  it('is indeterminate without a value', () => {
    render(<Progress aria-label="Waiting" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-state', 'indeterminate');
  });
  it('clamps the fill width', () => {
    const {container} = render(<Progress aria-label="x" value={250} />);
    expect(container.querySelector('.progress-fill')).toHaveStyle({width: '100%'});
  });
  it('sets the fill width from value and max', () => {
    const {container, rerender} = render(<Progress aria-label="x" value={25} max={50} />);
    expect(container.querySelector('.progress-fill')).toHaveStyle({width: '50%'});
    rerender(<Progress aria-label="x" value={0} />);
    expect(container.querySelector('.progress-fill')).toHaveStyle({width: '0%'});
  });
  it('reports data-state loading while in progress and complete at max', () => {
    const {rerender} = render(<Progress aria-label="x" value={10} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-state', 'loading');
    rerender(<Progress aria-label="x" value={100} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-state', 'complete');
  });
  it('indeterminate bars have no inline width so CSS can animate them', () => {
    const {container} = render(<Progress aria-label="x" />);
    expect((container.querySelector('.progress-fill') as HTMLElement).style.width).toBe('');
  });
  it('treats an explicit null like no value', () => {
    render(<Progress aria-label="x" value={null} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-state', 'indeterminate');
  });
  it('clamps negative values to an empty fill', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const {container} = render(<Progress aria-label="x" value={-20} />);
    expect(container.querySelector('.progress-fill')).toHaveStyle({width: '0%'});
    spy.mockRestore();
  });
  it('respects a custom max in aria-valuemax', () => {
    render(<Progress aria-label="x" value={3} max={5} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(bar).toHaveAttribute('aria-valuenow', '3');
  });
  it('is named by aria-label and forwards ref, className', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Progress ref={ref} aria-label="Upload" value={1} className="mine" />);
    expect(screen.getByRole('progressbar', {name: 'Upload'})).toBe(ref.current);
    expect(ref.current).toHaveClass('progress-bar', 'mine');
  });
  it('has no axe violations', async () => {
    const {container} = render(<Progress aria-label="Upload" value={40} />);
    expect(await axe(container)).toHaveNoViolations();
  });
  it('keeps Radix attributes on the bar and the fill', () => {
    const {container} = render(<Progress aria-label="x" value={30} max={60} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuetext', '50%');
    expect(bar).toHaveAttribute('data-value', '30');
    expect(bar).toHaveAttribute('data-max', '60');
    const fill = container.querySelector('.progress-fill')!;
    expect(fill).toHaveAttribute('data-state', 'loading');
    expect(fill).toHaveAttribute('data-value', '30');
    expect(fill).toHaveAttribute('data-max', '60');
  });
  it('indeterminate bars have no value attributes but keep data-max', () => {
    const {container} = render(<Progress aria-label="x" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).not.toHaveAttribute('aria-valuetext');
    expect(bar).not.toHaveAttribute('data-value');
    expect(bar).toHaveAttribute('data-max', '100');
    expect(container.querySelector('.progress-fill')).toHaveAttribute('data-state', 'indeterminate');
  });
  it('words the value with getValueLabel', () => {
    render(<Progress aria-label="x" value={3} max={5} getValueLabel={(v, m) => `${v} of ${m} files`} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '3 of 5 files');
  });
  it('treats a value over max as indeterminate and logs an error, like Radix', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Progress aria-label="x" value={250} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('data-state', 'indeterminate');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('Invalid prop `value` of value `250`'));
    spy.mockRestore();
  });
  it('falls back to max 100 for an invalid max and logs an error, like Radix', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Progress aria-label="x" value={50} max={-1} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('Invalid prop `max` of value `-1`'));
    spy.mockRestore();
  });
  it('lets the caller override attributes such as aria-valuetext', () => {
    render(<Progress aria-label="x" value={1} aria-valuetext="Step 1" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Step 1');
  });
  it('does not write NaN% when max is 0', () => {
    const {container} = render(<Progress aria-label="Load" value={5} max={0} />);
    expect(container.querySelector('.progress-fill')!.getAttribute('style') ?? '').not.toContain('NaN');
  });
});

describe('Progress name (ADR 0019)', () => {
  it('takes aria-labelledby instead of aria-label, and the type needs one of them', () => {
    render(
      <>
        <span id="up">Uploading</span>
        <Progress aria-labelledby="up" value={10} />
      </>,
    );
    expect(screen.getByRole('progressbar', {name: 'Uploading'})).toBeTruthy();
    // @ts-expect-error a Progress needs aria-label or aria-labelledby
    expect(<Progress value={10} />).toBeTruthy();
  });
});
