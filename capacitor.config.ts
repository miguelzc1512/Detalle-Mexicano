import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.detallemexicano.app',
  appName: 'Detalle Mexicano',
  webDir: 'dist',
  ios: {
    allowsBackForwardNavigationGestures: true
  }
};

export default config;
