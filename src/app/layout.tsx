import type { Metadata } from "next";
import { siteUrl } from "@/lib/siteUrl";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl() || "http://localhost:3000"),
  title: "SOS | Second Opinions",
  description: "Book an hour with a vetted architect or designer for a second opinion on your plans.",
  openGraph: {
    title: "SOS | Expert Consultation",
    description: "End-to-end strategy, planning, execution and consulting.",
    type: "website",
  },
};

import Preloader from "@/components/layout/Preloader";
import ScrollMemory from "@/components/layout/ScrollMemory";
import SiteChrome from "@/components/layout/SiteChrome";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <head>
        {/* Before first paint: skip the intro for returning visitors and apply the saved theme (no dark-to-light flash). */}
        <script dangerouslySetInnerHTML={{ __html: "try{var d=document.documentElement;if(sessionStorage.getItem('sos_intro')==='1'||location.pathname.indexOf('/quote-check')===0)d.classList.add('sos-seen');var t=localStorage.getItem('sos-theme')||localStorage.getItem('theme');if(t==='light'||t==='dark')d.setAttribute('data-theme',t)}catch(e){}" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Only the typefaces the site's own styles use. The home, Us and
            Platter stories load their extra display fonts themselves (see
            StoryPage), so other pages, like the ad landing page, stay light. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;900&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Special+Elite&family=Courier+Prime&family=Syne:wght@700;800&family=Space+Mono:wght@400;700&family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900&family=Syncopate:wght@400;700&family=Silkscreen:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-[100vh] flex flex-col relative">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10001] focus:rounded-md focus:bg-[var(--text-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--bg-base)]"
        >
          Skip to content
        </a>
        <ScrollMemory />
        <Preloader />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
