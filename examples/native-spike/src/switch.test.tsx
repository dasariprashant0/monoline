import {describe, expect, it, jest} from '@jest/globals';
import {render, screen, userEvent} from '@testing-library/react-native';
import {createRef, type ComponentRef} from 'react';
import type {View} from 'react-native';
import {Switch} from './switch';

describe('Switch', () => {
  it('renders an unchecked switch named by its label', async () => {
    await render(<Switch label="Autosave" />);
    const sw = screen.getByRole('switch', {name: 'Autosave'});
    expect(sw).not.toBeChecked();
    expect(sw).toBeEnabled();
    expect(screen.getByText('Autosave')).toBeOnTheScreen();
  });

  it('takes its name from aria-label when there is no label', async () => {
    await render(<Switch aria-label="Autosave" />);
    expect(screen.getByRole('switch', {name: 'Autosave'})).toBeOnTheScreen();
  });

  it('gives the 20px track a 48 × 48 touch target', async () => {
    await render(<Switch aria-label="Autosave" />);
    expect(screen.getByRole('switch')).toHaveProp('hitSlop', {top: 14, bottom: 14, left: 6, right: 6});
  });

  it('toggles itself when uncontrolled and reports the new state', async () => {
    const onCheckedChange = jest.fn();
    await render(<Switch label="Autosave" defaultChecked onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole('switch', {name: 'Autosave'});
    expect(sw).toBeChecked();
    await userEvent.setup().press(sw);
    expect(sw).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it('follows the checked prop when controlled', async () => {
    const onCheckedChange = jest.fn();
    await render(<Switch label="Autosave" checked={false} onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole('switch', {name: 'Autosave'});
    await userEvent.setup().press(sw);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    expect(sw).not.toBeChecked();
  });

  it('ignores presses when disabled', async () => {
    const onCheckedChange = jest.fn();
    await render(<Switch label="Autosave" disabled onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole('switch', {name: 'Autosave'});
    expect(sw).toBeDisabled();
    await userEvent.setup().press(sw);
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(sw).not.toBeChecked();
  });

  it('forwards its ref', async () => {
    const ref = createRef<ComponentRef<typeof View>>();
    await render(<Switch aria-label="Autosave" ref={ref} />);
    expect(ref.current).not.toBeNull();
  });
});
