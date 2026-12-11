import {describe, expect, it, jest} from '@jest/globals';
import {render, screen, userEvent} from '@testing-library/react-native';
import {createRef, type ComponentRef} from 'react';
import type {View} from 'react-native';
import native from '../../../packages/tokens/dist/native.json';
import {Button} from './button';
import type {ButtonVariant, Size} from './contracts';
import {ThemeProvider} from './theme';

const warm = native.colors.warm.orange;
const dark = native.colors.dark.orange;
const v = native.values;

describe('Button', () => {
  it('renders a button named by its label, solid and md by default', async () => {
    await render(<Button onPress={() => {}}>Save</Button>);
    const btn = screen.getByRole('button', {name: 'Save'});
    expect(btn).toBeEnabled();
    expect(btn).toHaveStyle({backgroundColor: warm.foreground, height: v['control-md'], borderRadius: 0});
    expect(screen.getByText('Save')).toHaveStyle({color: warm.background, fontSize: v['text-sm']});
  });

  it.each<[ButtonVariant, object, string]>([
    ['line', {borderColor: warm.foreground, borderWidth: 1, backgroundColor: 'transparent'}, warm.foreground],
    ['danger', {borderColor: warm.danger, borderWidth: 1}, warm.danger],
    ['ghost', {borderWidth: 0, backgroundColor: 'transparent'}, warm.foreground],
  ])('draws the %s variant from the tokens', async (variant, box, text) => {
    await render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole('button')).toHaveStyle(box);
    expect(screen.getByText('Go')).toHaveStyle({color: text});
  });

  it('underlines the ghost variant', async () => {
    await render(<Button variant="ghost">Edit</Button>);
    expect(screen.getByText('Edit')).toHaveStyle({textDecorationLine: 'underline', textDecorationColor: warm.muted});
  });

  it.each<[Size, number, number]>([
    ['sm', v['control-sm'], v['text-xs']],
    ['lg', v['control-lg'], v['text-base']],
  ])('sizes %s from the control tokens', async (size, height, fontSize) => {
    await render(<Button size={size}>Go</Button>);
    expect(screen.getByRole('button')).toHaveStyle({height});
    expect(screen.getByText('Go')).toHaveStyle({fontSize});
  });

  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button onPress={onPress}>Save</Button>);
    await userEvent.setup().press(screen.getByRole('button', {name: 'Save'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores presses and dims when disabled', async () => {
    const onPress = jest.fn();
    await render(
      <Button disabled onPress={onPress}>
        Save
      </Button>,
    );
    const btn = screen.getByRole('button', {name: 'Save'});
    expect(btn).toBeDisabled();
    expect(btn).toHaveStyle({opacity: v['opacity-disabled']});
    await userEvent.setup().press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is busy, keeps its label and ignores presses while loading', async () => {
    const onPress = jest.fn();
    await render(
      <Button loading onPress={onPress}>
        Save
      </Button>,
    );
    const btn = screen.getByRole('button', {name: 'Save'});
    expect(btn).toBeBusy();
    expect(btn).toBeDisabled();
    // The spinner is decoration, as on the web: aria-busy says it, an unnamed progressbar would not (axe found it on
    // the web render). The preset's ActivityIndicator mock has no role, so check the prop on the mocked host element.
    const spinner = screen.container.queryAll((n) => n.type === 'ActivityIndicator');
    expect(spinner).toHaveLength(1);
    expect(spinner[0]).toHaveProp('aria-hidden', true);
    await userEvent.setup().press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('takes the theme from ThemeProvider', async () => {
    await render(
      <ThemeProvider theme="dark">
        <Button>Save</Button>
      </ThemeProvider>,
    );
    expect(screen.getByRole('button')).toHaveStyle({backgroundColor: dark.foreground});
  });

  it('forwards its ref', async () => {
    const ref = createRef<ComponentRef<typeof View>>();
    await render(<Button ref={ref}>Save</Button>);
    expect(ref.current).not.toBeNull();
  });
});
