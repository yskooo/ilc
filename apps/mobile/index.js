import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import App from './App';

if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof FontFace !== 'undefined') {
  const font = Asset.fromModule(require('./assets/fonts/DMSans.ttf'));
  const face = new FontFace('DM Sans', `url("${font.uri}")`, { weight: '100 1000', display: 'swap' });
  document.fonts.add(face);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

