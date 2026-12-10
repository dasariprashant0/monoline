import {AppRegistry} from 'react-native';
import {Demo} from '../src/demo';

AppRegistry.registerComponent('demo', () => Demo);
// react-native-web takes the DOM element; React Native's types only know a native RootTag.
AppRegistry.runApplication('demo', {rootTag: document.getElementById('root') as never, initialProps: {}});
