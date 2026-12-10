import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// The web render: the components import `react-native`, which resolves to react-native-web here. The alias and two
// globals that Metro defines (`__DEV__`, and `global`, which react-native-web's Animated reads) are what Expo's web
// target adds for this spike (ADR 0023).
export default defineConfig({
  plugins: [react()],
  resolve: {alias: {'react-native': 'react-native-web'}, extensions: ['.web.tsx', '.web.ts', '.tsx', '.ts', '.js']},
  define: {__DEV__: 'false', global: 'globalThis'},
});
