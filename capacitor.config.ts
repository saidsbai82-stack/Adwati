import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.learnwithbrotes.adawati",
  appName: "أدواتي",
  webDir: "dist",
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: "#7C3AED",
      showSpinner: false,
    },
  },
};

export default config;
