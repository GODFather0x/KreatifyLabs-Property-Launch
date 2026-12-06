import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/newsreader";
import "./globals.css";
import { asset } from "@/lib/site";

// Runs before paint: the curtain shows once per session.
const INTRO_ONCE = `try{if(localStorage.getItem("orrin-motion")==="on"){document.documentElement.classList.add("motion-ok")}}catch(e){}try{var k="orrin-intro-seen";if(sessionStorage.getItem(k)==="1"){document.documentElement.dataset.intro="off"}else{sessionStorage.setItem(k,"1")}}catch(e){}`;

export const metadata: Metadata = {
  title: "The Orrin, Port Selwyn: choose your floor and home",
  description:
    "Follow The Orrin from the quay to the sky garden, then pick a floor, compare homes by availability and book a viewing for the one you want.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#a9c8e2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-stage="hero" suppressHydrationWarning>
      <head>
        <link rel="preload" as="image" href={asset("/poster/quay-wide.webp")} media="(min-width: 900px)" fetchPriority="high" />
        <link rel="preload" as="image" href={asset("/poster/quay-tall.webp")} media="(max-width: 899px)" fetchPriority="high" />
        <script dangerouslySetInnerHTML={{ __html: INTRO_ONCE }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
