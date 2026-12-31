"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/components/AuthProvider";
import { brand } from "@/config/brand";
import { track } from "@/lib/analytics";
import heroImg from "@/public/hero-pakistan.svg";

/* Playful tender mascots: eyes follow the email, look away on password. */
function Mascots({ look, away }: { look: number; away: boolean }) {
  const ex = away ? -5 : Math.max(-4, Math.min(4, look));
  const ey = away ? -3 : 1;
  const eye = (cx: number, cy: number) => (
    <g key={cx}>
      <circle cx={cx} cy={cy} r="7" fill="#fff" />
      <circle className="tp-auth-eye" cx={cx} cy={cy} r="3.2" fill="#102B3F"
        style={{ transform: `translate(${ex}px, ${ey}px)` }} />
      {away && <path d={`M ${cx - 7} ${cy - 2} Q ${cx} ${cy + 3} ${cx + 7} ${cy - 2}`} stroke="#102B3F" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
    </g>
  );
  return (
    <svg viewBox="0 0 260 190" className="tp-float mx-auto w-full max-w-[280px]" role="img"
      aria-label={away ? "Mascots looking away while you type your password" : "Friendly TenderPulse mascots"}>
      <ellipse cx="130" cy="176" rx="92" ry="10" fill="#000" opacity=".18" />
      <path d="M38 168 V96 a44 44 0 0 1 88 0 v72 Z" fill="#0FA47E" />
      <path d="M38 168 V96 a44 44 0 0 1 88 0 v72 Z" fill="url(#tpMascotShade)" />
      {eye(66, 92)}{eye(98, 92)}
      <path d="M70 118 Q82 128 94 118" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="52" cy="110" r="6" fill="#F9A8D4" opacity=".75" /><circle cx="112" cy="110" r="6" fill="#F9A8D4" opacity=".75" />
      <rect x="140" y="62" width="82" height="106" rx="26" fill="#FACC15" />
      <rect x="140" y="62" width="82" height="106" rx="26" fill="url(#tpMascotShade)" />
      {eye(166, 104)}{eye(196, 104)}
      <path d="M168 130 Q181 140 194 130" stroke="#102B3F" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="152" cy="122" r="6" fill="#FB923C" opacity=".8" /><circle cx="210" cy="122" r="6" fill="#FB923C" opacity=".8" />
      <defs><linearGradient id="tpMascotShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff" stopOpacity=".28" /><stop offset="55%" stopColor="#fff" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity=".14" /></linearGradient></defs>
    </svg>
  );
}

function Form({ mode }: { mode: "login" | "signup" }) {
  const { signIn, signUp, demo } = useAuth();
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
    if (err === "CONFIRM_EMAIL") { setMsg("Account ban gaya — email par confirmation link bheja gaya hai. Confirm karke login karein, phir 7-day trial activate hoga."); return; }
    if (err) { setMsg(err); return; }
    track(mode === "signup" ? "signup" : "login"); if (mode === "signup") track("trial_start"); router.push(next);
  }
  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <div className="grid overflow-hidden rounded-[28px] bg-white shadow-[0_30px_70px_-30px_rgba(16,43,63,.45)] ring-1 ring-slate-200 md:grid-cols-[1.05fr_1fr]">
        {/* Visual panel */}
        <div className="relative overflow-hidden bg-[#102B3F] px-7 py-9 text-white sm:px-10">
          <img src={heroImg.src} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-[80%_40%] opacity-35" />
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(16,43,63,.94),rgba(16,43,63,.72)_55%,rgba(8,127,101,.38))]" />
          <div aria-hidden className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#0FA47E]/30 blur-2xl" />
          <div aria-hidden className="absolute -bottom-20 -right-10 h-56 w-56 rounded-full bg-[#FACC15]/25 blur-3xl" />
          <div className="relative">
            <Link href="/" aria-label={`${brand.name} — homepage`} className="inline-flex items-center gap-2.5 rounded-full outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70">
              <svg width="34" height="26" viewBox="0 0 48 36" aria-hidden="true"><path d="M24 2 44 22l-7 7L24 16 11 29 4 22Z" fill="#0FA47E"/><path d="M24 16 37 29l-5 5-8-8-8 8-5-5Z" fill="#087F65" opacity=".72"/></svg>
              <span className="font-head text-[17px] font-bold !text-white">{brand.name}</span>
            </Link>
            <h2 className="mt-8 max-w-[340px] text-[30px] font-bold leading-[1.12] !text-white">
              {mode === "login" ? "Welcome back, contractor." : "Your next tender is waiting."}
            </h2>
            <p className="mt-3 max-w-[340px] text-[14.5px] leading-relaxed text-slate-200">
              PPRA, EPADS aur newspaper tenders — PEC match, exact CDR aur deadline alerts, ek hi jagah.
            </p>
            <div className="mt-7"><Mascots look={emailLen / 3} away={pwFocus && !showPw} /></div>
            <p className="mt-4 text-center text-[12px] font-medium text-slate-300" aria-live="polite">
              {pwFocus && !showPw ? "Password likhte waqt hum doosri taraf dekhte hain 🙈" : "SAMPLE preview · 7-day free trial"}
            </p>
          </div>
        </div>
        {/* Form panel */}
        <div className="px-7 py-9 sm:px-10">
          <h1 className="text-[26px] font-bold tracking-tight">{mode === "login" ? "Login" : "Start 7-Day Free Trial"}</h1>
          <p className="mt-1.5 text-sm text-muted">PEC contractors ke liye tender intelligence.</p>
          {demo && <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[13px] leading-relaxed"><b className="text-amber2">DEMO MODE:</b> Supabase keys abhi set nahi hain, is liye ye login sirf is browser mein demo session banata hai — koi asal account ya data save nahi hota.</p>}
          <form onSubmit={submit} className="mt-6 space-y-5">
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
                  className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[12px] font-bold text-[#087F65] transition hover:bg-emerald-50">
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {msg && <p className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-crimson" role="alert">{msg}</p>}
            <button disabled={busy}
              className="w-full rounded-full bg-[#087F65] py-3.5 text-[15px] font-bold text-white shadow-[0_14px_28px_-12px_rgba(8,127,101,.75)] transition hover:-translate-y-0.5 hover:bg-[#066B55] active:translate-y-0 disabled:opacity-60">
              {busy ? "Please wait…" : mode === "login" ? "Login →" : "Create account + start trial →"}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-muted">
            {mode === "login"
              ? <>Account nahi hai? <Link className="font-bold text-emerald2 hover:underline" href="/signup">7-day free trial shuru karein</Link></>
              : <>Pehle se account hai? <Link className="font-bold text-emerald2 hover:underline" href="/login">Login karein</Link></>}
          </p>
        </div>
      </div>
    </section>
  );
}
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  return <Suspense><Form mode={mode} /></Suspense>;
}
