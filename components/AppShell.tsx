"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { brand } from "@/config/brand";
import AuthGate from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";
import { LanguageToggle, useLanguage, type DictKey } from "@/lib/i18n";
import { tenders } from "@/lib/data";
import { Magnetic, SkeletonHandoff } from "@/components/Transitions";
import HeaderSearch from "@/components/HeaderSearch";
import { ContactIconButtons, LogoMark } from "@/components/ContactIcons";

/* Phase 1 — premium SaaS layout shell only (sidebar / header / trial banner).
   Hero, charts, stat cards and tender tables are untouched (later phases).
   Palette: Deep Navy #102B3F · Emerald #46516B · Cloud #F8FAFC ·
   Slate #64748B · Amber #C18D9B · Violet #8B5CF6 · Border #E2E8F0 · Text #0F172A */

const NAVY = "#102B3F";
const EMERALD = "#46516B";

/* Lucide-style stroke icons (inline, no new dependency), 24 viewBox, stroke 1.8 */
const paths: Record<string, React.ReactNode> = {
  command: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  bidroom: <><path d="M4 4h16v16H4z" opacity="0" /><rect x="3" y="4" width="5.5" height="16" rx="1.5" /><rect x="10.5" y="4" width="5.5" height="10" rx="1.5" /><path d="M18.5 4v7" /></>,
  tools: <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z" />,
  alerts: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /></>,
  onboarding: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  notifications: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /><circle cx="18" cy="5" r="2.4" fill="currentColor" stroke="none" /></>,
  subscription: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></>,
  invoices: <><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6M9 13h6M9 17h6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" /></>,
  support: <><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.6-3 4" /><path d="M12 17h.01" /></>,
  admin: <><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z" /><path d="m9 11.5 2 2 4-4.5" /></>,
  public: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  vault: <><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z" /><path d="m9 11.5 2 2 4-4.5" /></>,
  team: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5S13.9 16 14.5 19" /><path d="M16 5.4a3.2 3.2 0 0 1 0 5.9M17.8 14.9c1.5.7 2.4 2 2.7 4.1" /></>,
  tracking: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></>,
  crown: <path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6z" />,
};
function Icon({ name, size = 19 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {paths[name]}
    </svg>
  );
}

type Item = { icon: string; label: DictKey; href: string };
const groups: { heading: string; items: Item[] }[] = [
  { heading: "MENU", items: [
    { icon: "command", label: "sideCommand", href: "/dashboard" },
    { icon: "bidroom", label: "sideBidRoom", href: "/dashboard/bid-room" },
    { icon: "tools", label: "sideTools", href: "/dashboard/tools" },
    { icon: "alerts", label: "sideAlerts", href: "/dashboard/alerts" },
  ]},
  { heading: "WORKSPACE", items: [
    { icon: "vault", label: "sideVault", href: "/dashboard/vault" },
    { icon: "team", label: "sideTeam", href: "/dashboard/team" },
    { icon: "tracking", label: "sideTracking", href: "/dashboard/tracking" },
    { icon: "onboarding", label: "sideOnboarding", href: "/dashboard/onboarding" },
    { icon: "notifications", label: "sideNotifications", href: "/dashboard/notifications" },
    { icon: "subscription", label: "sideSubscription", href: "/dashboard/subscription" },
    { icon: "invoices", label: "sideInvoices", href: "/dashboard/invoices" },
    { icon: "settings", label: "sideSettings", href: "/dashboard/settings" },
    { icon: "support", label: "sideSupport", href: "/dashboard/support" },
    { icon: "admin", label: "sideAdmin", href: "/admin" },
    { icon: "public", label: "sidePublic", href: "/" },
  ]},
];

export default function AppShell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = (usePathname() || "").replace(/\/$/, "") || "/";
  const { user, demo, subscription, signOut, loading } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(()=>{try{setCollapsed(localStorage.getItem("tp-sidebar")==="collapsed")}catch{}},[]);
  const toggleCollapsed=()=>setCollapsed(v=>{try{localStorage.setItem("tp-sidebar",v?"expanded":"collapsed")}catch{};return !v});
  const [sideTheme,setSideTheme]=useState<"light"|"dark">("light");
  useEffect(()=>{try{setSideTheme(localStorage.getItem("tp-sidebar-theme")==="dark"?"dark":"light")}catch{}},[]);
  const setTheme=(v:"light"|"dark")=>{setSideTheme(v);try{localStorage.setItem("tp-sidebar-theme",v)}catch{}};
  const [profile, setProfile] = useState(false);
  const [unread, setUnread] = useState(0);
  const [bidBadge, setBidBadge] = useState(0);
  const [dept, setDept] = useState("All Departments");
  const [tendersOpen, setTendersOpen] = useState(true);
  const [hash, setHash] = useState("");
  useEffect(() => { const f=()=>setHash(window.location.hash); f(); window.addEventListener("hashchange",f); return ()=>window.removeEventListener("hashchange",f); }, []);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setDrawer(false); setProfile(false); }, [pathname]);
  useEffect(() => {
    try {
      const rows = JSON.parse(localStorage.getItem("tp-notifications") || "null");
      setUnread(Array.isArray(rows) ? rows.filter((r: { read?: boolean }) => !r.read).length : 1);
      const bids = JSON.parse(localStorage.getItem("tp-bidroom") || "[]");
      setBidBadge(Array.isArray(bids) ? bids.length : 0);
    } catch { setUnread(0); }
  }, [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [drawer]);
  useEffect(() => {
    if (!profile) return;
    const onDoc = (e: MouseEvent) => { if (!profileRef.current?.contains(e.target as Node)) setProfile(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setProfile(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [profile]);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href || pathname === "/"
    : href === "/" ? false
    : pathname === href || pathname.startsWith(href + "/");
  // Pressing any nav tab must open that section: never leave the mobile
  // drawer or profile menu covering the page after navigation.
  useEffect(() => { setDrawer(false); setProfile(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName || "")) {
        e.preventDefault();
        document.getElementById("tp-header-search")?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const displayName = user ? user.email.split("@")[0] : "Guest";
  const planLabel = subscription ? `${subscription.plan} · ${subscription.status}` : user ? "Free Trial" : "7-Day Free Trial";

  const sidebar = (compactable: boolean) => { const rail = compactable && collapsed; return (
    <div data-rail={rail} data-side-theme={sideTheme} className="tp-sidebar tp-sb9c flex h-full max-h-full min-h-0 w-full flex-1 flex-col overflow-hidden">
      <div className="tp-sb9c-rail" aria-label="Quick navigation">
        <Link href="/" aria-label="TenderPulse homepage" onClick={()=>setDrawer(false)} className="tp-sb9c-tp">TP</Link>
        {[["command","/dashboard","Command Center"],["invoices","/#all-tenders","All Tenders"],["bidroom","/dashboard/bid-room","Bid Room"],["tools","/dashboard/tools","Tools"],["alerts","/dashboard/alerts","Alerts"]].map(([ic,href,label])=>(
          <Link key={href} href={href} title={label} aria-label={label} onClick={()=>setDrawer(false)} className="tp-sb9c-railbtn" data-active={isActive(href)}><Icon name={ic} size={18}/></Link>))}
        <span className="tp-sb9c-railsp"/>
        {compactable && <button type="button" onClick={toggleCollapsed} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} className="tp-sb9c-railbtn tp-sb9c-railchev">{collapsed?"»":"«"}</button>}
        <button type="button" onClick={()=>setTheme(sideTheme==="dark"?"light":"dark")} aria-label="Toggle light dark sidebar" title="Light / Dark" className="tp-sb9c-railbtn">{sideTheme==="dark"?"☾":"☀"}</button>
      </div>
      {/* Brand (mobile: right padding reserves space for the close button) */}
      <div className={`shrink-0 px-5 pb-4 pt-5 ${compactable ? "" : "pr-[68px]"}`}>
        <Link href="/" aria-label={`${brand.name} — homepage`} onClick={() => setDrawer(false)}
          className={`tp-workspace-switch flex items-center gap-2.5 rounded-[12px] outline-none transition focus-visible:ring-2 focus-visible:ring-blue-600/40 ${compactable ? "justify-center lg:justify-start" : "justify-start"}`}>
          <span className="shrink-0"><LogoMark size={34} /></span>
          <span className={`min-w-0 ${compactable ? "hidden lg:block" : ""}`}>
            <span className={`font-head block font-bold leading-tight text-[#16283A] ${compactable ? "text-[14.5px] leading-[1.15]" : "text-[14px]"}`}>TenderPulse</span>
            <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-slate-500">Pakistan · PEC Tenders</span></span><span aria-hidden className="tp-switch-plus hidden">+</span>
        </Link>{compactable && <button type="button" onClick={toggleCollapsed} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} aria-expanded={!collapsed} className="tp-collapse-btn" title={collapsed?"Expand":"Collapse"}>{collapsed?"»":"«"}</button>}
      </div>

      {/* Grouped nav */}
      <nav aria-label="Workspace" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-8 [-webkit-overflow-scrolling:touch]">
        {groups.map((g) => (
          <div key={g.heading} className={`${compactable ? "mt-2.5" : "mt-3"} first:mt-1`}>
            <p className={`px-3 pb-1 text-[9.5px] opacity-70 font-bold uppercase tracking-[.14em] text-slate-400 ${compactable ? "hidden lg:block" : ""}`}>{g.heading}</p>
            <ul className="tp-group-list">
              {g.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined} title={t(item.label)} data-tip={t(item.label)} onClick={() => setDrawer(false)}
                      className={`flex items-center gap-3 rounded-[10px] px-3 ${compactable ? "py-[7px]" : "py-2"} text-[13px] font-medium transition-colors ${compactable ? "justify-center lg:justify-start" : ""} ${active ? "font-semibold text-[#14201A]" : "text-[#52667A] hover:text-[#16283A]"}`}
                      data-active={active}>
                      <span className={active ? "text-[#46516B]" : "text-[#7C8B82]"}><Icon name={item.icon} size={16} /></span>
                      <span className={compactable ? "hidden lg:inline" : ""}>{t(item.label)}</span>
                      {item.href === "/#all-tenders" && (<span className="ml-auto text-[11px] font-medium text-[#8A978E]">{tenders.length}</span>)}
                      {item.href === "/dashboard/notifications" && unread > 0 && (
                        <span className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">{unread}</span>
                      )}
                      {item.href === "/dashboard/bid-room" && bidBadge > 0 && (
                        <span className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#A9C6DF] px-1 text-[10px] font-bold text-white">{bidBadge}</span>
                      )}
                      <span aria-hidden className={`tp-chev ${compactable ? "hidden lg:block" : ""} ${((item.href === "/dashboard/notifications" && unread > 0) || (item.href === "/dashboard/bid-room" && bidBadge > 0)) ? "" : "ml-auto"}`}>›</span>
                    </Link>
                    {item.href === "/dashboard" && (<>
                      <button type="button" aria-expanded={tendersOpen} onClick={() => setTendersOpen(!tendersOpen)} className={`tp-side-parent ${compactable ? "justify-center lg:justify-start" : ""}`}>
                        <span className="text-[#DCE6FF]"><Icon name="invoices" size={16} /></span>
                        <span className={compactable ? "hidden lg:inline" : ""}>Tenders</span>
                        <span aria-hidden className={`ml-auto transition-transform ${tendersOpen ? "rotate-180" : ""} ${compactable ? "hidden lg:block" : ""}`}>⌄</span>
                      </button>
                      {tendersOpen && <ul className={`tp-submenu ${compactable ? "hidden lg:block" : ""}`}>
                        <li><Link href="/#latest-tenders" onClick={() => setDrawer(false)} className={hash !== "#all-tenders" && (pathname === "/" || pathname === "/dashboard") ? "tp-sub-active" : ""}>{t("tabLatest")}</Link></li>
                        <li><Link href="/#all-tenders" onClick={() => setDrawer(false)} className={hash === "#all-tenders" ? "tp-sub-active" : ""}>{t("sideAllTenders")}<span className="tp-side-count mono">{tenders.length}</span></Link></li>
                        <li><Link href="/#all-tenders" onClick={() => setDrawer(false)}>{t("savedSearches")}</Link></li>
                      </ul>}
                    </>)}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer: upgrade card + account/region */}
      <div className={`relative shrink-0 px-3.5 pb-3.5 ${compactable ? "hidden lg:block" : "px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))]"}`}>
        <div className={`tp-upgrade tp-glass-card relative overflow-hidden rounded-[16px] text-left ${compactable ? "p-4" : "p-3"}`}>
          <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] w-full" viewBox="0 0 200 90" preserveAspectRatio="none">
            {[0,1,2,3,4].map((r) => <path key={r} d={`M-10 ${34 + r * 13} C 40 ${12 + r * 13}, 80 ${56 + r * 13}, 125 ${30 + r * 13} S 190 ${18 + r * 13}, 215 ${38 + r * 13}`} fill="none" stroke="#94A3B8" strokeWidth="2.6" strokeDasharray="0.1 7" strokeLinecap="round" opacity={0.95 - r * 0.12} />)}
          </svg>
          <div className="relative">
            <p className="flex items-center gap-2 text-[14px] font-bold text-[#102B3F]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#102B3F] text-[#E7E0F2]"><Icon name="crown" size={15} /></span>Upgrade to Pro</p>
            <p className={`mt-1.5 leading-relaxed text-[#475569] ${compactable ? "text-[12px]" : "text-[11.5px] leading-snug [@media(max-height:640px)]:hidden"}`}>Exact CDR, contacts, newspaper cutouts &amp; deadline alerts.</p>
            <Link href="/pricing" onClick={() => setDrawer(false)} className={`group flex items-center justify-between rounded-full bg-white py-1.5 pl-4 pr-1.5 text-[13px] font-bold text-[#102B3F] shadow-[0_10px_22px_-12px_rgba(15,23,42,.5)] transition hover:-translate-y-0.5 ${compactable ? "mt-3.5" : "mt-2"}`}>
              Upgrade now
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#102B3F] text-white transition group-hover:translate-x-0.5" aria-hidden>→</span>
            </Link>
          </div>
        </div>
        <div className="tp-sb9c-theme" role="group" aria-label="Sidebar light dark mode">
          <button type="button" data-on={sideTheme==="light"} aria-pressed={sideTheme==="light"} onClick={()=>setTheme("light")}>☀ Light</button>
          <button type="button" data-on={sideTheme==="dark"} aria-pressed={sideTheme==="dark"} onClick={()=>setTheme("dark")}>☾ Dark</button>
        </div>
        <div className={`tp-sb9c-profile flex items-center gap-2.5 px-1 ${compactable ? "mt-3" : "mt-2"}`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: EMERALD }} aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-medium text-[#16283A]">{user ? user.email : "Guest"}</span>
            <span className="block text-[11px] text-slate-500">Guest · {planLabel}</span>
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2.5 border-t border-slate-900/[.07] px-1 pt-3 text-[13px] font-medium text-[#16283A]">
          <svg width="22" height="15" viewBox="0 0 22 15" aria-hidden="true" className="shrink-0 rounded-[2px]"><rect width="22" height="15" fill="#01411C"/><rect width="5.5" height="15" fill="#fff"/><circle cx="14" cy="7.5" r="3.4" fill="#fff"/><circle cx="15.2" cy="6.8" r="2.9" fill="#01411C"/><path d="m17.6 4.6.5 1.1 1.2.1-.9.8.3 1.2-1.1-.7-1 .7.3-1.2-.9-.8 1.2-.1z" fill="#fff"/></svg>
          Pakistan
          <span className="ml-auto text-slate-400"><Icon name="chevron" size={15} /></span>
        </div>
      </div>
    </div>
  ); };

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#F5F6FA] text-[#0F172A]">
      {/* Desktop full sidebar / tablet compact rail */}
      <aside style={{width:collapsed?64:284}} className="tp-aside sticky top-0 hidden h-screen shrink-0 lg:block">{sidebar(true)}</aside>

      {/* Mobile drawer + backdrop */}
      <div className={`fixed inset-0 z-50 lg:hidden ${drawer ? "" : "pointer-events-none"}`} aria-hidden={!drawer}>
        <button type="button" aria-label="Close navigation" tabIndex={drawer ? 0 : -1} onClick={() => setDrawer(false)}
          className={`absolute inset-0 bg-[#102B3F]/60 backdrop-blur-[2px] transition-opacity duration-300 ${drawer ? "opacity-100" : "opacity-0"}`} />
        <aside className={`absolute inset-y-0 left-0 flex h-[100dvh] max-h-[100dvh] w-[300px] max-w-[88vw] flex-col overflow-hidden rounded-none shadow-[24px_0_48px_-24px_rgba(22,40,58,.35)] transition-transform duration-300 ease-out ${drawer ? "translate-x-0" : "-translate-x-full"}`}
          role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)}
            className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-[10px] text-slate-500 transition hover:bg-white/70 hover:text-[#16283A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
            <Icon name="close" size={20} />
          </button>
          {sidebar(false)}
        </aside>
      </div>

      <div className="min-w-0 flex-1">
        {/* Top header */}
        <header className="tp-navpanel tp-g1a-header sticky top-3 z-30 mx-3 mt-3 sm:mx-5">
          <div className="flex min-h-[62px] items-center gap-2.5 px-3.5 py-2 sm:gap-3 sm:px-5 lg:h-[64px] lg:py-0">
            <button type="button" aria-label="Open navigation menu" aria-expanded={drawer} onClick={() => setDrawer(true)}
              className="tp-iconbtn shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 lg:hidden">
              <Icon name="menu" size={20} />
            </button>
            <div className="min-w-0 flex-1 xl:flex-none">
              <p className="truncate text-[12px] font-medium leading-tight text-[#8B96A9]">Dashboard <span aria-hidden="true">/</span> <span className="text-[#7FA8C9]">{title}</span></p>
              <h1 className="truncate text-[20px] font-bold leading-tight text-[#171927] lg:text-[24px]">{title}</h1>
            </div>
            <nav aria-label="Primary" className="tp-pillnav mx-auto hidden xl:flex">
              <Link href="/" aria-current={pathname === "/" || pathname === "/dashboard" ? "page" : undefined}>{t("sideCommand")}</Link>
              <Link href="/#all-tenders">{t("sideAllTenders")}</Link>
              <Link href="/dashboard/bid-room" aria-current={pathname.startsWith("/dashboard/bid-room") ? "page" : undefined}>{t("sideBidRoom")}</Link>
              <Link href="/dashboard/tools" aria-current={pathname.startsWith("/dashboard/tools") ? "page" : undefined}>{t("sideTools")}</Link>
              <Link href="/pricing" aria-current={pathname === "/pricing" ? "page" : undefined}>Pricing</Link>
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <HeaderSearch />
              <span className="hidden md:block"><LanguageToggle /></span>
              <label className="relative hidden xl:block">
                <span className="sr-only">Department filter</span>
                <select aria-label="All Departments" value={dept} onChange={(e) => { setDept(e.target.value); router.push(e.target.value === "All Departments" ? "/dashboard" : "/dashboard?q=" + encodeURIComponent(e.target.value.replace(/^/, ""))); }}
                  className="!w-auto cursor-pointer !rounded-full !border-[#DCE5EC] !bg-white !py-2 !pl-3 !pr-8 shadow-sm !text-[13px] font-medium text-[#102B3F]">
                  <option>All Departments</option>
                  {Array.from(new Set(tenders.map((x) => x.department))).map((d) => <option key={d} value={d}>{d.replace(/^/, "")}</option>)}
                </select>
              </label>
              <Link href="/dashboard/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                className="tp-iconbtn relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
                <Icon name="alerts" size={19} />
                {unread > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">{unread}</span>}
              </Link>
              {/* Profile / account dropdown */}
              <div className="relative" ref={profileRef}>
                <button type="button" aria-haspopup="menu" aria-expanded={profile} onClick={() => setProfile((v) => !v)}
                  className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition hover:bg-white/10">
                  <span className="grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: EMERALD }} aria-hidden="true">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden text-left xl:block">
                    <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-tight text-[#171927]">{loading ? "…" : displayName}</span>
                    <span className="block text-[11px] leading-tight text-[#8B96A9]">{planLabel}</span>
                  </span>
                  <span className="hidden text-slate-400 sm:block"><Icon name="chevron" size={15} /></span>
                </button>
                {profile && (
                  <div role="menu" className="tp-origin-menu absolute right-0 top-[calc(100%+8px)] w-60 rounded-[12px] border border-[#E2E8F0] bg-white p-2 shadow-[0_16px_40px_rgba(16,43,63,.14)]">
                    <div className="border-b border-[#E2E8F0] px-3 py-2.5">
                      <p className="truncate text-[13px] font-semibold">{user ? user.email : "Guest"}</p>
                      <p className="text-[11.5px] text-[#64748B]">Pakistan · {planLabel}</p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">{t("sampleNote")}</p>
                    </div>
                    <div className="py-1.5 md:hidden"><LanguageToggle /></div>
                    {user ? (
                      <>
                        <Link role="menuitem" href="/dashboard/settings" onClick={() => setProfile(false)} className="block rounded-[8px] px-3 py-2 text-[13.5px] hover:bg-[#F8FAFC]">{t("sideSettings")}</Link>
                        <Link role="menuitem" href="/dashboard/subscription" onClick={() => setProfile(false)} className="block rounded-[8px] px-3 py-2 text-[13.5px] hover:bg-[#F8FAFC]">{t("sideSubscription")}</Link>
                        <Link role="menuitem" href="/" onClick={() => setProfile(false)} className="block rounded-[8px] px-3 py-2 text-[13.5px] hover:bg-[#F8FAFC]">{t("sidePublic")}</Link>
                        <button role="menuitem" type="button" onClick={() => { setProfile(false); signOut(); }}
                          className="block w-full rounded-[8px] px-3 py-2 text-left text-[13.5px] font-medium text-[#DC2626] hover:bg-red-50">Logout</button>
                      </>
                    ) : (
                      <>
                        <Link role="menuitem" href="/login" onClick={() => setProfile(false)} className="block rounded-[8px] px-3 py-2 text-[13.5px] hover:bg-[#F8FAFC]">Login</Link>
                        <Link role="menuitem" href="/signup" onClick={() => setProfile(false)} className="mt-1 block rounded-[8px] px-3 py-2.5 text-center text-[13.5px] font-semibold text-white" style={{ background: EMERALD }}>7-Day Free Trial</Link>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Trial banner (dashboard hero carries trial status in header/sidebar) */}
        {pathname !== "/dashboard" && pathname !== "/" && <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#EAD9DF] bg-[#F8EFF2] px-4 py-2 text-[13px] text-[#46516B] sm:px-6">
          <span className="text-[#C18D9B]"><Icon name="crown" size={15} /></span>
          <b>{t("trialBanner")}</b>
          <span className="text-[#46516B]">— {t("trialBannerText")}</span>
          <Link className="ml-auto inline-block py-1.5 font-semibold underline-offset-2 hover:underline" style={{ color: EMERALD }} href="/pricing">{t("upgrade")} →</Link>
        </div>}

        <main id="main" className="mx-auto w-full max-w-[1600px] px-3.5 py-3.5 sm:px-5 sm:py-4">
          <AuthGate><SkeletonHandoff>{children}</SkeletonHandoff></AuthGate>
        </main>
        {/* Dashboard footer — full replica of the homepage footer */}
        <footer className="mt-6 bg-navy text-slate-200">
          <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-8 px-5 py-10 text-sm lg:grid-cols-5">
            <div className="col-span-2 lg:col-span-1">
              <Link href="/" aria-label={`${brand.name} — homepage`} className="flex items-center gap-2.5 rounded-[12px] font-bold text-white outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70">
                <LogoMark size={40} /><span>{brand.name}</span>
              </Link>
              <p className="mt-2 leading-6 text-slate-300">Independent tender intelligence by {brand.owner}. Not a government department. Always verify from the official notice.</p>
              <div className="mt-4">
                <ContactIconButtons variant="dark" />
                <p className="mt-3 text-[13px] leading-6 text-slate-300">
                  <a className="inline-block py-1.5 font-semibold text-white hover:underline" href={brand.whatsapp} target="_blank" rel="noopener noreferrer">{brand.phone}</a>
                  <br />
                  <a className="inline-block break-all py-1.5 hover:text-white hover:underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>
                </p>
              </div>
            </div>
            {([
              ["Provinces", ["Punjab", "Sindh", "KPK", "Balochistan", "Islamabad"].map((pr) => [`/tenders/${pr.toLowerCase()}`, `${pr} tenders`] as [string, string])],
              ["Categories", [["/tenders/category/roads-bridges", "Roads & Bridges"], ["/tenders/category/buildings", "Buildings"], ["/tenders/category/water-supply-sewerage", "Water Supply & Sewerage"], ["/tenders/category/solar-electrical", "Solar & Electrical"], ["/tenders/category/consultancy", "Consultancy"]] as [string, string][]],
              ["Company", [["/about", "About"], ["/contact", "Contact"], ["/methodology", "Methodology"], ["/sources", "Sources"], ["/faq", "FAQ"], ["/help", "Help Center"], ["/sitemap", "Sitemap"]] as [string, string][]],
              ["Legal", [["/privacy-policy", "Privacy Policy"], ["/terms", "Terms"], ["/cookie-policy", "Cookie Policy"], ["/disclaimer", "Disclaimer"]] as [string, string][]],
            ] as [string, [string, string][]][]).map(([title, links]) => (
              <div key={title}>
                <b className="text-white">{title}</b>
                {links.map(([href, label]) => (
                  <p key={href} className="mt-1"><Link className="inline-block py-1.5 hover:text-white hover:underline" href={href}>{label}</Link></p>
                ))}
              </div>
            ))}
          </div>
          <div className="border-t border-white/10">
            <div className="mx-auto flex max-w-[1600px] flex-wrap justify-between gap-2 px-5 py-4 text-xs text-slate-300">
              <span>© 2026 {brand.name}. </span>
              <span>PPRA · EPADS · Jang · Dawn · Nawaiwaqt · Express</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
