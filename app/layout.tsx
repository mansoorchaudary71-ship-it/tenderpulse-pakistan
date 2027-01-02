import "./globals.css";
import { brand } from "@/config/brand";
import { siteUrl } from "@/lib/site-url";
import type { Metadata } from "next";
import AuthProvider from "@/components/AuthProvider";
import Analytics from "@/components/Analytics";
import { LanguageProvider } from "@/lib/i18n";
import CookieConsent from "@/components/CookieConsent";
import { headers } from "next/headers";
import { FloatingAI } from "@/components/FloatingAI";

// Base-path-safe asset URLs: preview lives under /tenderpulse-pakistan.
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const metadata: Metadata = {
  title: { default: brand.name + " — Pakistan Tender Intelligence", template: "%s | " + brand.name },
  description: brand.tagline + ". PPRA, EPADS and newspaper tenders for PEC contractors C-A to C-6.",
  metadataBase: new URL(siteUrl),
  openGraph: { title: brand.name, description: brand.tagline, type: "website", images: [{ url: "/og-image.svg", width: 1200, height: 630, alt: brand.name }] },
  twitter: { card: "summary_large_image", title: brand.name, description: brand.tagline, images: ["/og-image.svg"] },
  icons: { icon: `${base}/favicon.svg` },
  manifest: `${base}/manifest.webmanifest`,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = process.env.STATIC_EXPORT === "1" ? undefined : (await headers()).get("x-nonce") || undefined;
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", priceCurrency: "PKR" },
  };
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Noto+Nastaliq+Urdu:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <script type="application/ld+json" nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:font-bold">
          Skip to content
        </a>
        <LanguageProvider><AuthProvider>{children}</AuthProvider></LanguageProvider>
        <Analytics /><CookieConsent /><FloatingAI />
      </body>
    </html>
  );
}
