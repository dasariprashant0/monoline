import {useState} from 'react';
import {ScrollView, Text, View} from 'react-native';
import {Button} from './button';
import type {ButtonVariant, ThemeName} from './contracts';
import {Input} from './input';
import {Switch} from './switch';
import {ThemeProvider, useTheme} from './theme';

const variants: ButtonVariant[] = ['solid', 'line', 'ghost', 'danger'];

function Page({theme, onTheme}: {theme: ThemeName; onTheme: (t: ThemeName) => void}) {
  const {colors: c, values: v, font} = useTheme();
  const label = {color: c.muted, fontFamily: font, fontSize: v['text-xs'], textTransform: 'uppercase'} as const;
  return (
    <ScrollView
      testID="page"
      style={{backgroundColor: c.background}}
      contentContainerStyle={{padding: v.s6, gap: v.s5}}
    >
      <Text style={label}>Buttons</Text>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: v.s3}}>
        {variants.map((variant) => (
          <Button key={variant} testID={`btn-${variant}`} variant={variant}>
            {variant === 'danger' ? 'Delete' : 'Save'}
          </Button>
        ))}
        <Button testID="btn-loading" loading>
          Save
        </Button>
        <Button testID="btn-disabled" disabled>
          Save
        </Button>
        <Button testID="btn-sm" size="sm" variant="line">
          Save
        </Button>
        <Button testID="btn-lg" size="lg" variant="line">
          Save
        </Button>
      </View>
      <Text style={label}>Inputs</Text>
      <View style={{gap: v.s3, maxWidth: v['container-sm']}}>
        <Input testID="input" aria-label="Email" placeholder="you@example.com" />
        <Input testID="input-invalid" aria-label="Name" defaultValue="Ada" invalid />
        <Input testID="input-disabled" aria-label="Team" defaultValue="Read-only" disabled />
      </View>
      <Text style={label}>Switches</Text>
      <View style={{gap: v.s4}}>
        <Switch testID="switch" label="Autosave" />
        <Switch testID="switch-on" label="Sync" defaultChecked />
        <Switch
          testID="theme"
          label="Dark theme"
          checked={theme === 'dark'}
          onCheckedChange={(on) => onTheme(on ? 'dark' : 'warm')}
        />
      </View>
    </ScrollView>
  );
}

/** The page the web build renders: every variant and state, with a switch that changes the theme. */
export function Demo() {
  const [theme, setTheme] = useState<ThemeName>('warm');
  return (
    <ThemeProvider theme={theme}>
      <Page theme={theme} onTheme={setTheme} />
    </ThemeProvider>
  );
}
