"use client";
import { useState } from "react";
import { apiPath } from "@/lib/match";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { track } from "@/lib/analytics";

const plans = [
  { id: "starter", name: "Starter", price: 2999, features: ["1 province", "Daily email digest", "CDR calculator"] },
  { id: "pro", name: "Pro Contractor", price: 5999, pop: true, features: ["All provinces + newspapers", "WhatsApp alerts", "Bid Room + BOQ tools", "Corrigendum tracking"] },
  { id: "enterprise", name: "Enterprise", price: 14999, features: ["Whole firm team included", "Priority alerts", "Admin support"] },
];
// Owner fills these via env — no account number is invented in code.
const payDetails: Record<string, string> = {
  raast: process.env.NEXT_PUBLIC_PAY_RAAST || "",
  jazzcash: process.env.NEXT_PUBLIC_PAY_JAZZCASH || "",
  easypaisa: process.env.NEXT_PUBLIC_PAY_EASYPAISA || "",
  bank: process.env.NEXT_PUBLIC_PAY_BANK || "",
};

export default function PricingClient() {
  const router = useRouter();
  const { user, demo, subscription, accessToken, refreshSubscription } = useAuth();
  const [plan, setPlan] = useState<any>(null);
  const [method, setMethod] = useState("raast");
  const [msg, setMsg] = useState("");

  async function startTrial() { track("trial_start");
    if (!user) { router.push("/signup?next=/dashboard"); return; }
    if (demo) {
      const trial = { plan: "pro", status: "trialing", trial_ends_at: new Date(Date.now() + 7 * 864e5).toISOString() };
      localStorage.setItem("tp-demo-subscription", JSON.stringify(trial));
      await refreshSubscription();
      setMsg("DEMO trial activate ho gaya (sirf is browser mein). Dashboard kholein.");
      return;
    }
    const token = await accessToken();
    const r = await fetch(apiPath("/api/trial"), { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? "7-day free trial activate ho gaya hai." : (j.error || "Trial activate nahi hua."));
    await refreshSubscription();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) { track("payment_submit",{plan:plan?.id});
    e.preventDefault();
    if (!user) { router.push("/login?next=/pricing"); return; }
    const f = new FormData(e.currentTarget);
    f.set("plan", plan.id); f.set("amount", String(plan.price));
    if (demo) { // static preview has no API server; demo record stays in browser
      const rows = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
      rows.push({ id: "DEMO-" + Date.now(), plan: plan.name, method: String(f.get("method")), reference: String(f.get("reference")), amount: plan.price, status: "pending", email: user.email });
      localStorage.setItem("tp-demo-proofs", JSON.stringify(rows));
      setMsg("DEMO: payment proof is browser mein save ho gaya, admin page par approve karke flow test karein. Asal receipt Supabase keys ke baad upload hoga.");
      return;
    }
    const token = await accessToken();
    const r = await fetch(apiPath("/api/payment-proof"), {
      method: "POST", body: f,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) {
      if (j.demo) {
        const rows = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
        rows.push({ id: "DEMO-" + Date.now(), plan: plan.name, method: String(f.get("method")), reference: String(f.get("reference")), amount: plan.price, status: "pending", email: user.email });
        localStorage.setItem("tp-demo-proofs", JSON.stringify(rows));
        setMsg("DEMO: payment proof is browser mein save ho gaya, admin page par approve karke flow test karein. Asal receipt Supabase keys ke baad upload hoga.");
      } else setMsg("Receipt submit ho gaya hai. Admin verify karega, phir subscription 30 din ke liye active ho jayegi.");
    } else setMsg(j.error || "Submission failed — reference check karke retry karein.");
  }

  return (
    <div>
      {demo && <p className="card p-4 text-sm mb-4 bg-amber-50"><b className="text-amber2">DEMO MODE:</b> Supabase keys set nahi hain. Login, trial aur payment proof sirf is browser mein demo ke tor par chalte hain — koi asal payment ya account nahi banta.</p>}
      {subscription && <p className="card p-4 text-sm mb-4">Aapki subscription: <b>{subscription.plan}</b> — {subscription.status}{subscription.trial_ends_at ? ` (trial ends ${new Date(subscription.trial_ends_at).toLocaleDateString("en-PK")})` : ""}</p>}
      <div className="grid md:grid-cols-3 gap-4">
        {plans.map(p => (
          <div key={p.id} className={`card p-6 ${p.pop ? "border-2 border-emerald2" : ""}`}>
            {p.pop && <span className="badge bg-emerald2 text-white">Most Popular</span>}
            <h2 className="text-xl font-bold mt-2">{p.name}</h2>
            <p className="mono text-3xl font-bold mt-3">PKR {p.price.toLocaleString("en-PK")}<span className="text-sm text-muted">/month</span></p>
            <ul className="mt-4 space-y-2 text-sm">{p.features.map(f => <li key={f}>✓ {f}</li>)}</ul>
            <button className="btn w-full mt-6" onClick={startTrial}>7-Day Free Trial</button>
            <button className="btn-ghost w-full mt-2" onClick={() => setPlan(p)}>Pay &amp; submit receipt</button>
          </div>
        ))}
      </div>
      {msg && !plan && <p className="text-sm mt-4 font-semibold text-emerald2">{msg}</p>}
      <p className="card p-4 text-sm mt-4"><b>Flat-rate team pricing — no per-seat lock-in.</b> One firm price covers your whole bidding team on Pro and Enterprise.</p>
      <p className="text-xs text-muted mt-4">Prices are launch placeholders — confirm final pricing before charging. Payment Raast/JazzCash/EasyPaisa/bank se manual hai; receipt admin verify karta hai. {!user && <>Pehle <Link className="font-bold text-emerald2" href="/signup">account banayein</Link>.</>}</p>
      {plan && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form onSubmit={submit} className="card p-6 max-w-md w-full">
            <h3 className="font-bold text-lg">Pay for {plan.name} — <span className="tabular-data">PKR {plan.price.toLocaleString("en-PK")}</span></h3>
            <div className="space-y-3 mt-4">
              <div><label>Method</label>
                <select name="method" value={method} onChange={e => setMethod(e.target.value)}>
                  <option value="raast">Raast</option><option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">EasyPaisa</option><option value="bank">Bank Transfer</option>
                </select></div>
              <p className="text-sm bg-canvas border border-line rounded-md p-3">
                {payDetails[method]
                  ? <>Is par payment bhejein: <b className="mono">{payDetails[method]}</b></>
                  : <>Payment account details owner ki taraf se abhi set nahi hain — payment bhejne se pehle WhatsApp par confirm karein. Koi number yahan invent nahi kiya gaya.</>}
              </p>
              <div><label>Transaction reference</label><input name="reference" required minLength={4} /></div>
              <div><label>Receipt upload (JPG/PNG/WebP/PDF, max 5MB)</label><input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,.pdf" /></div>
            </div>
            {msg && <p className="text-sm mt-3 text-emerald2 font-semibold">{msg}</p>}
            <div className="flex gap-2 mt-5">
              <button className="btn flex-1">Submit for verification</button>
              <button type="button" className="btn-ghost" onClick={() => setPlan(null)}>Close</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
