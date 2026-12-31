import Link from "next/link";import {brand} from "@/config/brand";
export default function PublicShell({children}:{children:React.ReactNode}){return <div>
<header className="bg-white border-b border-line sticky top-0 z-40"><div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
<Link href="/" className="font-head font-extrabold text-lg"><span className="text-emerald2">●</span> {brand.name}</Link>
<nav className="hidden md:flex gap-5 text-sm font-semibold text-muted"><Link href="/tenders/punjab">Tenders</Link><Link href="/pricing">Pricing</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link></nav>
<div className="flex gap-2"><Link className="btn-ghost" href="/dashboard">Dashboard</Link><Link className="btn" href="/pricing">7-Day Free Trial</Link></div></div>
<div className="h-1 bg-gradient-to-r from-deepgreen via-emerald2 to-amber2"/></header>
<main>{children}</main>
<footer className="bg-navy text-slate-200 mt-16"><div className="max-w-7xl mx-auto px-4 py-10 grid md:grid-cols-4 gap-6 text-sm">
<div><b className="text-white">{brand.name}</b><p className="mt-2 text-slate-400">Independent tender intelligence. Not a government department. Always verify from the official notice.</p></div>
<div><b className="text-white">Provinces</b>{["Punjab","Sindh","KPK","Balochistan","Islamabad"].map(p=><p key={p}><Link href={`/tenders/${p.toLowerCase()}`}>{p} tenders</Link></p>)}</div>
<div><b className="text-white">Categories</b><p><Link href="/tenders/category/roads-bridges">Roads & Bridges</Link></p><p><Link href="/tenders/category/buildings">Buildings</Link></p><p><Link href="/tenders/category/solar-electrical">Solar & Electrical</Link></p></div>
<div><b className="text-white">Company</b><p><Link href="/about">About</Link></p><p><Link href="/privacy-policy">Privacy Policy</Link></p><p><Link href="/terms">Terms</Link></p></div>
</div></footer></div>}
