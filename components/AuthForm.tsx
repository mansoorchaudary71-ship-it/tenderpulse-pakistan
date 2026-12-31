"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/components/AuthProvider";
import { brand } from "@/config/brand";
import { track } from "@/lib/analytics";

function Form({ mode }: { mode: "login" | "signup" }) {
  const { signIn, signUp, demo } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/dashboard";
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || ""), password = String(f.get("password") || "");
    const err = mode === "login" ? await signIn(email, password)
      : await signUp(email, password, String(f.get("company") || ""));
    setBusy(false);
    if (err === "CONFIRM_EMAIL") { setMsg("Account ban gaya — email par confirmation link bheja gaya hai. Confirm karke login karein, phir 7-day trial activate hoga."); return; }
    if (err) { setMsg(err); return; }
    track(mode==="signup"?"signup":"login"); if(mode==="signup") track("trial_start"); router.push(next);
  }
  return (
    <section className="max-w-md mx-auto px-4 py-14">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">{mode === "login" ? "Login" : "Start 7-Day Free Trial"}</h1>
        <p className="text-sm text-muted mt-2"><Link href="/" aria-label={`${brand.name} — homepage`} className="rounded-[4px] font-semibold text-emerald2 outline-none transition hover:underline focus-visible:ring-2 focus-visible:ring-emerald-600/60">{brand.name}</Link> — PEC contractors ke liye tender intelligence.</p>
        {demo && <p className="mt-3 text-sm bg-amber-50 border border-amber-200 rounded-md p-3"><b className="text-amber2">DEMO MODE:</b> Supabase keys abhi set nahi hain, is liye ye login sirf is browser mein demo session banata hai — koi asal account ya data save nahi hota. Owner keys lagne par yehi page asal Supabase Auth se chalega.</p>}
        <form onSubmit={submit} className="space-y-3 mt-5">
          {mode === "signup" && <div><label>Company / firm name</label><input name="company" required minLength={2} placeholder="e.g. ABC Construction (Pvt) Ltd" /></div>}
          <div><label>Email</label><input name="email" type="email" required autoComplete="email" placeholder="you@company.pk" /></div>
          <div><label>Password</label><input name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
          {msg && <p className="text-sm font-semibold text-crimson">{msg}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Login" : "Create account + start trial"}</button>
        </form>
        <p className="text-sm text-muted mt-4">
          {mode === "login"
            ? <>Account nahi hai? <Link className="font-bold text-emerald2" href="/signup">7-day free trial shuru karein</Link></>
            : <>Pehle se account hai? <Link className="font-bold text-emerald2" href="/login">Login karein</Link></>}
        </p>
      </div>
    </section>
  );
}
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  return <Suspense><Form mode={mode} /></Suspense>;
}
