import type { Metadata, Viewport } from "next";
import "./globals.css";

import { PlayerProvider } from "@/context/PlayerContext";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { CustomCursor } from "@/components/ui/CustomCursor";
import { PWARegister } from "@/components/PWARegister";
import { MosaicSplash } from "@/components/ui/MosaicSplash";

export const viewport: Viewport = {
  themeColor: "#040409",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "EchoStream",
  description: "Lossless Music Streaming Web App",
  applicationName: "EchoStream",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "EchoStream",
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="referrer" content="no-referrer" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"/>
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&display=swap" rel="stylesheet"/>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet"/>
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
      </head>
      <body className="bg-background-dark text-slate-100 font-display selection:bg-accent/30 selection:text-white">
        <MosaicSplash />
        <PWARegister />
        <PlayerProvider>
          <ThemeProvider>
            <CustomCursor />
            {children}
          </ThemeProvider>
        </PlayerProvider>
      </body>
    </html>
  );
}
