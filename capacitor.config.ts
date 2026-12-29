// Capacitor configuration for packaging Vanshraj Tours & Travels as native iOS & Android apps
const config = {
  appId: 'com.vanshrajtravels.app',
  appName: 'Vanshraj Travels',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#071426',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#071426',
    },
  },
};

export default config;
