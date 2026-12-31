import "./globals.css";
import { brand } from "@/config/brand";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Nastaliq_Urdu, Plus_Jakarta_Sans } from "next/font/google";
import AuthProvider from "@/components/AuthProvider";
import Analytics from "@/components/Analytics";
import { LanguageProvider } from "@/lib/i18n";

const heading = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-heading",
  display: "swap",
});
const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});
const urdu = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urdu-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: brand.name + " — Pakistan Tender Intelligence", template: "%s | " + brand.name },
  description: brand.tagline + ". PPRA, EPADS and newspaper tenders for PEC contractors C-A to C-6.",
  metadataBase: new URL(brand.domain),
  openGraph: { title: brand.name, description: brand.tagline, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", priceCurrency: "PKR" },
  };
  return (
    <html lang="en" className={`${heading.variable} ${sans.variable} ${mono.variable} ${urdu.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:font-bold">
          Skip to content
        </a>
        <LanguageProvider><AuthProvider>{children}</AuthProvider></LanguageProvider>
        <Analytics />
      </body>
    </html>
  );
}
