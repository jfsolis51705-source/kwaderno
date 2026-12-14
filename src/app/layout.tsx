import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/app/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegister } from "@/components/app/sw-register";
import { ScreenGuard } from "@/components/screen-guard";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "KWADERNO", template: "%s · KWADERNO" },
  description: "Inventory, sales and utang for sari-sari stores — by KELSON.",
  applicationName: "KWADERNO",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "KWADERNO", statusBarStyle: "default" },
  // proprietary: no search indexing, no caching copies, no AI training (see LICENSE)
  robots: { index: false, follow: false, nocache: true, noimageindex: true, googleBot: { index: false, follow: false, noimageindex: true } },
  other: { "ai-content": "noai, noimageai", copyright: "All rights reserved. See LICENSE." },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0e7c86" },
    { media: "(prefers-color-scheme: dark)", color: "#121a22" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <ThemeProvider>
          {children}
          <Toaster />
          <ServiceWorkerRegister />
          <ScreenGuard />
        </ThemeProvider>
      </body>
    </html>
  );
}
