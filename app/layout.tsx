import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/newsreader";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Orrin, Port Selwyn: choose your floor and home",
  description:
    "Follow The Orrin from the quay to the sky garden, then pick a floor, compare homes by availability and book a viewing for the one you want.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0d1413",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-tone="dusk" data-stage="hero">
      <body>{children}</body>
    </html>
  );
}
