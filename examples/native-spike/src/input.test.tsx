import {describe, expect, it, jest} from '@jest/globals';
import {render, screen, userEvent} from '@testing-library/react-native';
import {createRef, useState, type ComponentRef} from 'react';
import type {TextInput} from 'react-native';
import native from '../../../packages/tokens/dist/native.json';
import type {Size} from './contracts';
import {Input} from './input';

const warm = native.colors.warm.orange;
const v = native.values;

describe('Input', () => {
  it('renders a text field named by aria-label, md by default', async () => {
    await render(<Input aria-label="Email" placeholder="you@example.com" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAccessibleName('Email');
    expect(input).toBeEnabled();
    expect(input).toHaveStyle({height: v['control-md'], borderColor: warm.foreground, color: warm.foreground});
    expect(input).toHaveProp('placeholderTextColor', warm.muted);
  });

  it.each<[Size, number]>([
    ['sm', v['control-sm']],
    ['lg', v['control-lg']],
  ])('sizes %s from the control tokens', async (size, height) => {
    await render(<Input aria-label="Email" size={size} />);
    expect(screen.getByLabelText('Email')).toHaveStyle({height});
  });

  it('keeps its own text when uncontrolled and reports each change', async () => {
    const onValueChange = jest.fn();
    await render(<Input aria-label="Name" defaultValue="A" onValueChange={onValueChange} />);
    const input = screen.getByLabelText('Name');
    await userEvent.setup().type(input, 'da');
    expect(input).toHaveDisplayValue('Ada');
    expect(onValueChange).toHaveBeenLastCalledWith('Ada');
  });

  it('shows the controlled value', async () => {
    function Controlled() {
      const [value, setValue] = useState('');
      return <Input aria-label="Name" value={value} onValueChange={(t) => setValue(t.toUpperCase())} />;
    }
    await render(<Controlled />);
    const input = screen.getByLabelText('Name');
    await userEvent.setup().type(input, 'ab');
    expect(input).toHaveDisplayValue('AB');
  });

  it('draws the danger border and sets aria-invalid when invalid', async () => {
    await render(<Input aria-label="Email" invalid />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveStyle({borderColor: warm.danger});
    expect(input).toHaveProp('aria-invalid', true);
  });

  it('sets no aria-invalid when valid', async () => {
    await render(<Input aria-label="Email" />);
    expect(screen.getByLabelText('Email')).not.toHaveProp('aria-invalid');
  });

  it('is read-only and dimmed when disabled', async () => {
    const onValueChange = jest.fn();
    await render(<Input aria-label="Email" disabled onValueChange={onValueChange} />);
    const input = screen.getByLabelText('Email');
    expect(input).toBeDisabled();
    expect(input).toHaveStyle({opacity: v['opacity-disabled']});
    await userEvent.setup().type(input, 'x');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('forwards its ref', async () => {
    const ref = createRef<ComponentRef<typeof TextInput>>();
    await render(<Input aria-label="Email" ref={ref} />);
    expect(ref.current).not.toBeNull();
  });
});
