"use client";import Link from "next/link";import {usePathname,useRouter} from "next/navigation";import {useState} from "react";import {brand} from "@/config/brand";import AuthGate from "@/components/AuthGate";import AuthStatus from "@/components/AuthStatus";import {LanguageToggle,useLanguage,type DictKey} from "@/lib/i18n";
const nav:[string,DictKey,string][]=[["⌂","sideCommand","/dashboard"],["▦","sideBidRoom","/dashboard/bid-room"],["⚒","sideTools","/dashboard/tools"],["🔔","sideAlerts","/dashboard/alerts"],["✦","sideOnboarding","/dashboard/onboarding"],["◎","sideNotifications","/dashboard/notifications"],["▤","sideSubscription","/dashboard/subscription"],["🧾","sideInvoices","/dashboard/invoices"],["⚙","sideSettings","/dashboard/settings"],["?","sideSupport","/dashboard/support"],["⚙","sideAdmin","/admin"],["↩","sidePublic","/"]];
export default function AppShell({title,children}:{title:string;children:React.ReactNode}){const {t}=useLanguage();const router=useRouter();const pathname=usePathname();const [q,setQ]=useState("");
return <div className="min-h-screen flex bg-canvas">
<aside className="w-60 shrink-0 text-white hidden md:flex flex-col" style={{background:"#102B3F"}}>
<div className="p-4 border-b border-white/10"><div className="font-head font-bold text-white"><span className="text-emerald-400">●</span> {brand.short}</div><div className="text-xs text-slate-300">{t("sideTagline")}</div></div>
<div className="p-3"><Link href="/dashboard/bid-room" className="block rounded-md px-3 py-2 text-sm font-semibold text-white" style={{background:"#087F65"}}>{t("newBid")}</Link></div>
<nav aria-label="Workspace" className="px-2 space-y-1 text-sm">{nav.map(([i,l,h])=><Link key={h} href={h} className={`flex gap-3 px-3 py-2 rounded-md ${(pathname||"").replace(/\/$/,"")===h?"nav-active":""}`}><span>{i}</span>{t(l)}</Link>)}</nav>
<div className="mt-auto p-4 text-xs text-slate-300 border-t border-white/10">TenderPulse Pakistan · Navy / emerald</div></aside>
<div className="flex-1 min-w-0">
<header className="bg-topbar border-b border-line px-4 py-3 flex items-center justify-between gap-3">
<div><h1 className="font-bold text-lg">{title}</h1><p className="text-xs text-muted">{t("sampleNote")}</p></div>
<div className="flex items-center gap-3"><LanguageToggle/><form className="hidden md:flex flex-1 max-w-xl gap-2" onSubmit={e=>{e.preventDefault();router.push("/dashboard?q="+encodeURIComponent(q));}}><input aria-label="Search tenders" value={q} onChange={e=>setQ(e.target.value)} placeholder={t("searchPlaceholder")}/><button className="btn shrink-0" style={{background:"#087F65"}} type="submit" aria-label="Search">⌕</button></form><AuthStatus/></div></header>
<div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm"><b className="text-amber2">{t("trialBanner")}</b> — {t("trialBannerText")} <Link className="font-bold text-emerald2" href="/pricing">{t("upgrade")}</Link></div>
<nav className="md:hidden flex gap-2 px-4 py-2 overflow-x-auto text-sm font-semibold">{nav.map(([i,l,h])=><Link key={h} href={h} className="badge bg-white">{t(l)}</Link>)}</nav>
<main id="main" className="p-4"><AuthGate>{children}</AuthGate></main></div></div>}
