import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.echostream.app",
  appName: "EchoStream",
  webDir: "public",
  server: {
    // Points to your local or hosted server so Next.js APIs run natively
    url: "http://192.168.29.20:3000",
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
