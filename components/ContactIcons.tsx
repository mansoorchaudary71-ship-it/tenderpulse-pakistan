"use client";
import { useEffect, useState } from "react";
import { brand } from "@/config/brand";

/** TenderPulse logo mark: emerald pulse-roof over a navy/black rounded tile. */
export function LogoMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0 drop-shadow-[0_8px_16px_rgba(8,127,101,.35)]">
      <defs>
        <linearGradient id="tpLogoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#12344C" />
          <stop offset="100%" stopColor="#050D14" />
        </linearGradient>
        <linearGradient id="tpLogoPulse" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#087F65" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#tpLogoBg)" />
      <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="12.25" fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="1.5" />
      <path d="M24 8 40 23l-5.5 5.5L24 18 13.5 28.5 8 23Z" fill="url(#tpLogoPulse)" />
      <path d="M10 36h8l3-6 4.5 9 3.5-3H38" fill="none" stroke="#A7F3D0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsAppGlyph() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.9-4.45 9.9-9.91C21.94 6.45 17.5 2 12.04 2Zm0 18.13a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 4.54 0 8.23 3.7 8.23 8.24 0 4.54-3.69 8.24-8.23 8.24Zm4.52-6.16c-.25-.13-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.13-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.13.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.6.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.28Z" />
    </svg>
  );
}

function PhoneGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailGlyph() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2.5" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}

/**
 * WhatsApp / phone / mail icon buttons — one component for every footer
 * (public site, Command Center dashboard, auth) so they always match.
 * variant "dark" = on navy/black footer, "light" = on white surfaces.
 */
export function ContactIconButtons({ variant = "dark", withLabels = false }: { variant?: "dark" | "light"; withLabels?: boolean }) {
  const base = withLabels
    ? "flex min-h-[44px] items-center gap-2.5 rounded-full px-4 py-2 text-[13px] font-bold transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
    : "grid h-11 w-11 place-items-center rounded-full transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70";
  const styles = variant === "dark"
    ? [
        "bg-[#25D366] text-[#052E16] shadow-[0_10px_22px_-10px_rgba(37,211,102,.8)] hover:brightness-105",
        "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20",
        "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20",
      ]
    : [
        "bg-[#25D366] text-[#052E16] shadow-[0_10px_22px_-10px_rgba(37,211,102,.8)] hover:brightness-105",
        "bg-[#102B3F] text-white hover:bg-[#173A55]",
        "bg-white text-[#102B3F] ring-1 ring-[#DCE5EC] hover:bg-[#F8FAFC]",
      ];
  const items = [
    { href: brand.whatsapp, label: `WhatsApp ${brand.phone}`, text: `WhatsApp ${brand.phone}`, icon: <WhatsAppGlyph />, external: true },
    { href: `tel:${brand.phoneHref}`, label: `Call ${brand.phone}`, text: `Call ${brand.phone}`, icon: <PhoneGlyph />, external: false },
    { href: `mailto:${brand.supportEmail}`, label: `Email ${brand.supportEmail}`, text: brand.supportEmail, icon: <MailGlyph />, external: false },
  ];
  return (
    <div className={`flex ${withLabels ? "flex-col items-stretch gap-2" : "items-center gap-2.5"}`} role="group" aria-label="Contact TenderPulse Pakistan">
      {items.map((item, i) => (
        <a key={item.label} href={item.href} aria-label={item.label} title={item.label}
          {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={`${base} ${styles[i]}`}>
          {item.icon}
          {withLabels && <span className="break-all">{item.text}</span>}
        </a>
      ))}
    </div>
  );
}

/**
 * Floating circular contact button, bottom-right on every page.
 * Pressing it expands a tab with WhatsApp / phone / mail actions.
 */
export function FloatingContact() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open ]);
  const rows = [
    { href: brand.whatsapp, label: "WhatsApp", sub: brand.phone, icon: <WhatsAppGlyph />, cls: "bg-[#25D366] text-[#052E16]", external: true },
    { href: `tel:${brand.phoneHref}`, label: "Call us", sub: brand.phone, icon: <PhoneGlyph />, cls: "bg-[#102B3F] text-white", external: false },
    { href: `mailto:${brand.supportEmail}`, label: "Email us", sub: brand.supportEmail, icon: <MailGlyph />, cls: "bg-white text-[#102B3F] ring-1 ring-[#DCE5EC]", external: false },
  ];
  return (
    <>
      {open && <button type="button" aria-label="Close contact options" onClick={() => setOpen(false)} className="fixed inset-0 z-[54] cursor-default bg-transparent" />}
      <div className="fixed bottom-24 right-4 z-[55] flex flex-col items-end gap-3 md:bottom-6 md:right-6" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div
          role="menu"
          aria-label="Contact options"
          aria-hidden={!open}
          className={`w-[248px] origin-bottom-right overflow-hidden rounded-[20px] bg-[#07151F]/95 p-2 shadow-[0_28px_55px_-18px_rgba(3,20,15,.75)] ring-1 ring-emerald-300/20 backdrop-blur transition-all duration-300 [transition-timing-function:cubic-bezier(.16,1,.3,1)] ${open ? "pointer-events-auto translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-90 opacity-0"}`}
        >
          <p className="px-3 pb-1.5 pt-2 text-[11px] font-bold uppercase tracking-[.14em] text-emerald-300/80">Contact TenderPulse</p>
          {rows.map((r, i) => (
            <a key={r.label} role="menuitem" href={r.href} tabIndex={open ? 0 : -1}
              {...(r.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="flex items-center gap-3 rounded-[14px] px-2.5 py-2.5 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
              style={{ transitionDelay: open ? `${i * 45}ms` : "0ms" }}>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full shadow-lg ${r.cls}`}>{r.icon}</span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold leading-tight text-white">{r.label}</span>
                <span className="block truncate text-[11.5px] leading-tight text-emerald-50/60">{r.sub}</span>
              </span>
              <span className="ml-auto text-emerald-300" aria-hidden>→</span>
            </a>
          ))}
        </div>
        <button
          type="button"
          aria-label={open ? "Close contact options" : "Contact us on WhatsApp, phone or email"}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((v) => !v)}
          className="group relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#10B981] to-[#065F46] text-white shadow-[0_18px_36px_-12px_rgba(6,95,70,.85)] ring-1 ring-white/25 transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/50 active:scale-95"
        >
          <span className={`absolute inset-0 rounded-full bg-emerald-400/40 ${open ? "" : "animate-ping [animation-duration:2.4s]"}`} aria-hidden />
          <span className={`relative transition-transform duration-300 ${open ? "rotate-90" : ""}`} aria-hidden>
            {open ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>
            )}
          </span>
          <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#25D366] text-[9px] font-bold text-[#052E16] ring-2 ring-white" aria-hidden>3</span>
        </button>
      </div>
    </>
  );
}
