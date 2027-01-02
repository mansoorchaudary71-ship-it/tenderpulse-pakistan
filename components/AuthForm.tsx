"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/components/AuthProvider";
import { brand } from "@/config/brand";
import { track } from "@/lib/analytics";
import heroImg from "@/public/hero-pakistan.svg";
import { LogoMark } from "@/components/ContactIcons";

/* Playful tender mascots: eyes follow the email, look away on password. */
function Mascots({ look, away }: { look: number; away: boolean }) {
  const ex = away ? -5 : Math.max(-4, Math.min(4, look));
  const ey = away ? -3 : 1;
  const eye = (cx: number, cy: number) => (
    <g key={cx}>
      <circle cx={cx} cy={cy} r="7" fill="#FFFFFF" />
      <circle className="tp-auth-eye" cx={cx} cy={cy} r="3.2" fill="#1C2B43"
        style={{ transform: `translate(${ex}px, ${ey}px)` }} />
      {away && <path d={`M ${cx - 7} ${cy - 2} Q ${cx} ${cy + 3} ${cx + 7} ${cy - 2}`} stroke="#1C2B43" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
    </g>
  );
  return (
    <svg viewBox="0 0 260 190" className="tp-float mx-auto w-full max-w-[280px]" role="img"
      aria-label={away ? "Mascots looking away while you type your password" : "Friendly TenderPulse mascots"}>
      <ellipse cx="130" cy="176" rx="92" ry="10" fill="#101B2D" opacity=".18" />
      <path d="M38 168 V96 a44 44 0 0 1 88 0 v72 Z" fill="#B9CFFB" />
      <path d="M38 168 V96 a44 44 0 0 1 88 0 v72 Z" fill="url(#tpMascotShade)" />
      {eye(66, 92)}{eye(98, 92)}
      <path d="M70 118 Q82 128 94 118" stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="52" cy="110" r="6" fill="#B9CFFB" opacity=".75" /><circle cx="112" cy="110" r="6" fill="#B9CFFB" opacity=".75" />
      <rect x="140" y="62" width="82" height="106" rx="26" fill="#DCE7FD" />
      <rect x="140" y="62" width="82" height="106" rx="26" fill="url(#tpMascotShade)" />
      {eye(166, 104)}{eye(196, 104)}
      <path d="M168 130 Q181 140 194 130" stroke="#1C2B43" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="152" cy="122" r="6" fill="#F2CD8F" opacity=".8" /><circle cx="210" cy="122" r="6" fill="#F2CD8F" opacity=".8" />
      <defs><linearGradient id="tpMascotShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".28" /><stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="100%" stopColor="#101B2D" stopOpacity=".14" /></linearGradient></defs>
    </svg>
  );
}

function Form({ mode }: { mode: "login" | "signup" }) {
  const { signIn, signInWithGoogle, signUp, demo } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/dashboard";
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [emailLen, setEmailLen] = useState(0);
  const [pwFocus, setPwFocus] = useState(false);
  const [showPw, setShowPw] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || ""), password = String(f.get("password") || "");
    const err = mode === "login" ? await signIn(email, password)
      : await signUp(email, password, String(f.get("company") || ""));
    setBusy(false);
    if (err === "CONFIRM_EMAIL") { setMsg("Account created — a confirmation link has been sent to your email. Confirm it and log in, then your 7-day trial will activate."); return; }
    if (err) { setMsg(err); return; }
    track(mode === "signup" ? "signup" : "login"); if (mode === "signup") track("trial_start"); router.push(next);
  }
  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <div className="grid overflow-hidden rounded-[28px] bg-white shadow-[0_30px_70px_-30px_rgba(28,43,67,.45)] ring-1 ring-slate-200 md:grid-cols-[1.05fr_1fr]">
        {/* Visual panel */}
        <div className="relative overflow-hidden bg-[#1C2B43] px-7 py-9 text-white sm:px-10">
          <img src={heroImg.src} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-[80%_40%] opacity-35" />
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(28,43,67,.94),rgba(28,43,67,.72)_55%,rgba(75,145,216,.38))]" />
          <div aria-hidden className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#B9CFFB]/30 blur-2xl" />
          <div aria-hidden className="absolute -bottom-20 -right-10 h-56 w-56 rounded-full bg-[#DCE7FD]/25 blur-3xl" />
          <div className="relative">
            <Link href="/" aria-label={`${brand.name} — homepage`} className="inline-flex items-center gap-2.5 rounded-full outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70">
              <LogoMark size={38} />
              <span className="font-head text-[17px] font-bold !text-white">{brand.name}</span>
            </Link>
            <h2 className="mt-8 max-w-[340px] text-[30px] font-bold leading-[1.12] !text-white">
              {mode === "login" ? "Welcome back, contractor." : "Your next tender is waiting."}
            </h2>
            <p className="mt-3 max-w-[340px] text-[14.5px] leading-relaxed text-slate-200">
              PPRA, EPADS and newspaper tenders — PEC match, exact CDR and deadline alerts, all in one place.
            </p>
            <div className="mt-7"><Mascots look={emailLen / 3} away={pwFocus && !showPw} /></div>
            <p className="mt-4 text-center text-[12px] font-medium text-slate-300" aria-live="polite">
              {pwFocus && !showPw ? "We look away while you type your password 🙈" : "7-day free trial"}
            </p>
          </div>
        </div>
        {/* Form panel */}
        <div className="px-7 py-9 sm:px-10">
          <h1 className="text-[26px] font-bold tracking-tight">{mode === "login" ? "Login" : "Start 7-Day Free Trial"}</h1>
          <p className="mt-1.5 text-sm text-muted">Tender intelligence for PEC contractors.</p>
          
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); setMsg(""); const err = await signInWithGoogle(next); setBusy(false); if (err) setMsg(err); }}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-slate-300 bg-white py-3 text-[14.5px] font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#E5A23B" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#E5A23B" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#7FCFC5" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16 44 24 44z"/><path fill="#356DF3" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
            Continue with Google
          </button>
          <div className="mt-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted" aria-hidden>
            <span className="h-px flex-1 bg-slate-200" />or with email<span className="h-px flex-1 bg-slate-200" />
          </div>
          <form onSubmit={submit} className="mt-5 space-y-5">
            {mode === "signup" && (
              <div><label htmlFor="tp-company">Company / firm name</label>
                <input id="tp-company" className="tp-auth-input" name="company" required minLength={2} placeholder="e.g. ABC Construction (Pvt) Ltd" /></div>
            )}
            <div><label htmlFor="tp-email">Email</label>
              <input id="tp-email" className="tp-auth-input" name="email" type="email" required autoComplete="email"
                placeholder="you@company.pk" onChange={(e) => setEmailLen(e.target.value.length)} /></div>
            <div><label htmlFor="tp-password">Password</label>
              <div className="relative">
                <input id="tp-password" className="tp-auth-input !pr-16" name="password" type={showPw ? "text" : "password"}
                  required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="••••••••" onFocus={() => setPwFocus(true)} onBlur={() => setPwFocus(false)} />
                <button type="button" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw}
                  className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[12px] font-bold text-[#2458D9] transition hover:bg-emerald-50">
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {msg && <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-crimson" role="alert">{msg}</p>}
            <button disabled={busy}
              className="w-full rounded-full bg-[#2458D9] py-3.5 text-[15px] font-bold text-white shadow-[0_14px_28px_-12px_rgba(75,145,216,.75)] transition hover:-translate-y-0.5 hover:bg-[#2458D9] active:translate-y-0 disabled:opacity-60">
              {busy ? "Please wait…" : mode === "login" ? "Login →" : "Create account + start trial →"}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-muted">
            {mode === "login"
              ? <>No account yet? <Link className="font-bold text-emerald2 hover:underline" href="/signup">Start your 7-day free trial</Link></>
              : <>Already have an account? <Link className="font-bold text-emerald2 hover:underline" href="/login">Log in</Link></>}
          </p>
        </div>
      </div>
    </section>
  );
}
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  return <Suspense><Form mode={mode} /></Suspense>;
}
