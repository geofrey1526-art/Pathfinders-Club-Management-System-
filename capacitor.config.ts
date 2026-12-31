// Optional native store packaging configuration for Google Play Store (Android) and Apple App Store (iOS).
// To wrap this built web bundle with Capacitor:
//   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
//   npm run build && npx cap add android && npx cap add ios && npx cap sync
const config = {
  appId: 'org.pathfinders.clubmanager',
  appName: 'Pathfinders Club Management System',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#14532d',
      showSpinner: false,
    },
  },
};

export default config;
