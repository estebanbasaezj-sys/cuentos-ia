import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import Header from "@/components/sofia/Header";

export const metadata: Metadata = {
  title: { default: "Sofia • Cuentos mágicos", template: "%s • Sofia" },
  description:
    "Elige un personaje, un mundo y un objeto mágico. Sofia escribe, ilustra y narra un cuento único para leer en familia.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Sofia" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head>
        <link rel="preload" href="/fonts/fredoka.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/nunito.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
        </Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
