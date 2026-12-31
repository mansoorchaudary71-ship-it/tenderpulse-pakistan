import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { brand } from "@/config/brand";
export const metadata = { title: "Page Not Found", robots: { index: false, follow: false } };
export default function NotFound() {
  return <PublicShell><section className="max-w-3xl mx-auto px-4 py-20 text-center">
    <p className="mono text-6xl font-bold text-emerald2">404</p>
    <h1 className="text-3xl font-extrabold mt-4">This page could not be found</h1>
    <p className="text-muted mt-4 leading-7">The tender or page may have moved, closed, or never existed. Check the address, or start again from the tender directory.</p>
    <div className="flex flex-wrap gap-3 justify-center mt-8">
      <Link className="btn" href="/tenders/punjab">Browse tenders</Link>
      <Link className="btn-ghost" href="/">Home</Link>
      <a className="btn-ghost" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp us</a>
    </div>
  </section></PublicShell>;
}
