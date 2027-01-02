"use client";
import { brand } from "@/config/brand";

/** TenderPulse logo mark: blush/lavender pulse-roof over a navy/black rounded tile. */
export function LogoMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0 drop-shadow-[0_8px_16px_rgba(75,145,216,.35)]">
      <defs>
        <linearGradient id="tpLogoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2458D9" />
          <stop offset="100%" stopColor="#101B2D" />
        </linearGradient>
        <linearGradient id="tpLogoPulse" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4B91D8" />
          <stop offset="100%" stopColor="#4B91D8" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#tpLogoBg)" />
      <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="12.25" fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="1.5" />
      <path d="M24 8 40 23l-5.5 5.5L24 18 13.5 28.5 8 23Z" fill="url(#tpLogoPulse)" />
      <path d="M10 36h8l3-6 4.5 9 3.5-3H38" fill="none" stroke="#DCE7FD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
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
        "bg-[#7FCFC5] text-[#0F7A70] shadow-[0_10px_22px_-10px_rgba(127,207,197,.8)] hover:brightness-105",
        "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20",
        "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20",
      ]
    : [
        "bg-[#7FCFC5] text-[#0F7A70] shadow-[0_10px_22px_-10px_rgba(127,207,197,.8)] hover:brightness-105",
        "bg-[#1C2B43] text-white hover:bg-[#2458D9]",
        "bg-white text-[#1C2B43] ring-1 ring-[#DCE7FD] hover:bg-[#EEF3FE]",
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
