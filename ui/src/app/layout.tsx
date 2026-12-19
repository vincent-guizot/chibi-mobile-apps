import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Playfair_Display, Nunito, Dancing_Script } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["600", "700", "800"] });
const dancing = Dancing_Script({ variable: "--font-dancing", subsets: ["latin"], weight: ["500", "600"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["800", "900"] });

export const metadata: Metadata = {
  title: { default: "Chibi — Chindo Bestie", template: "%s · Chibi" },
  description: "Good People, Better Days. Meet • Chat • Explore",
  applicationName: "Chibi",
  appleWebApp: { capable: true, title: "Chibi", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

// Zoom tidak dikunci (aksesibilitas).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B63F6",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${playfair.variable} ${nunito.variable} ${dancing.variable} antialiased`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
