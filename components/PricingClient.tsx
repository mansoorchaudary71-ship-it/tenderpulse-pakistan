"use client";
import { useMemo, useState } from "react";
import { apiPath } from "@/lib/match";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { track } from "@/lib/analytics";
import { GlideTabs, Magnetic, ProgressButton, VelocityTilt } from "@/components/Transitions";

/*
  Win-Win pricing calculator (reference-card layout, TenderPulse identity).
  Rates are LAUNCH PLACEHOLDERS per plan — the owner confirms final
  pricing before any real charging. No payment account number is invented.
*/
const plans = [
  { id: "starter", name: "Starter", monthly: 2999, annual: 2399, pop: false, features: ["1 province", "Daily email digest", "CDR calculator"] },
  { id: "pro", name: "Pro Contractor", monthly: 5999, annual: 4799, pop: true, features: ["All provinces + newspapers", "WhatsApp alerts", "Bid Room + BOQ tools", "Corrigendum tracking"] },
  { id: "enterprise", name: "Enterprise", monthly: 14999, annual: 11999, pop: false, features: ["Whole firm team included", "Priority alerts", "Admin support", "Department intelligence"] },
] as const;
type Plan = (typeof plans)[number];
type Cycle = "monthly" | "annual";

const payDetails: Record<string, string> = {
  raast: process.env.NEXT_PUBLIC_PAY_RAAST || "",
  jazzcash: process.env.NEXT_PUBLIC_PAY_JAZZCASH || "",
  easypaisa: process.env.NEXT_PUBLIC_PAY_EASYPAISA || "",
  bank: process.env.NEXT_PUBLIC_PAY_BANK || "",
};
const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK")}`;

export default function PricingClient() {
  const router = useRouter();
  const { user, demo, subscription, accessToken, refreshSubscription } = useAuth();
  const [plan, setPlan] = useState<Plan>(plans[1]);
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState("raast");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [trialBusy, setTrialBusy] = useState(false);
  const [trialDone, setTrialDone] = useState(false);

  const price = cycle === "monthly" ? plan.monthly : plan.annual;
  const total = useMemo(
    () => (cycle === "monthly" ? plan.monthly : plan.annual * 12),
    [plan, cycle],
  );
  const annualSaving = (plan.monthly - plan.annual) * 12;

  async function startTrial() {
    track("trial_start");
    setTrialBusy(true);
    try { await new Promise((r) => setTimeout(r, 650)); } finally { setTrialBusy(false); }
    if (!user) { router.push("/signup?next=/dashboard"); return; }
    if (demo) {
      const trial = { plan: plan.id, status: "trialing", trial_ends_at: new Date(Date.now() + 7 * 864e5).toISOString() };
      localStorage.setItem("tp-demo-subscription", JSON.stringify(trial));
      await refreshSubscription();
      setTrialDone(true); setMsg("Trial activate ho gaya (sirf is browser mein). Dashboard kholein.");
      return;
    }
    const token = await accessToken();
    const r = await fetch(apiPath("/api/trial"), { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setTrialDone(true); setMsg(r.ok ? "7-day free trial activate ho gaya hai." : (j.error || "Trial activate nahi hua."));
    await refreshSubscription();
  }

  function saveDemoProof(f: FormData) {
    const rows = JSON.parse(localStorage.getItem("tp-demo-proofs") || "[]");
    rows.push({
      id: "TP-" + Date.now(), plan: plan.name, method: String(f.get("method")),
      reference: String(f.get("reference")), amount: total, billing_cycle: cycle,
      status: "pending", email: user?.email,
    });
    localStorage.setItem("tp-demo-proofs", JSON.stringify(rows));
    setMsg("Payment proof is browser mein save ho gaya, admin page par approve karke flow test karein. Asal receipt Supabase keys ke baad upload hoga.");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    track("payment_submit", { plan: plan.id });
    if (!user) { router.push("/login?next=/pricing"); return; }
    const f = new FormData(e.currentTarget);
    f.set("plan", plan.id);
    f.set("amount", String(total));
    f.set("billing_cycle", cycle);
    if (demo) { saveDemoProof(f); return; }
    setBusy(true);
    try {
      const token = await accessToken();
      const r = await fetch(apiPath("/api/payment-proof"), {
        method: "POST", body: f,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      if (r?.ok) {
        if (j.demo) saveDemoProof(f);
        else setMsg("Receipt submit ho gaya hai. Admin verify karega, phir subscription active ho jayegi.");
      } else setMsg(j.error || "Submission failed — reference check karke retry karein.");
    } finally { setBusy(false); }
  }

  return (
    <div>
      {subscription && (
        <p className="card mb-4 p-4 text-sm">
          Aapki subscription: <b>{subscription.plan}</b> — {subscription.status}
          {subscription.trial_ends_at ? ` (trial ends ${new Date(subscription.trial_ends_at).toLocaleDateString("en-PK")})` : ""}
        </p>
      )}

      {/* Win-Win card on a soft abstract backdrop, like the reference */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#E7ECEF] bg-[linear-gradient(160deg,#F7F5F2,#EEF1F3_55%,#E9EEF1)] px-3 py-8 sm:px-8 sm:py-12">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-32 h-80 w-80 rounded-full bg-white/70 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-16 h-96 w-96 rounded-full bg-[#DDE8E4]/80 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-10 h-64 w-[560px] -translate-x-1/2 rounded-[100%] bg-white/50 blur-2xl" />

        <div className="relative mx-auto max-w-4xl rounded-[24px] bg-white p-5 shadow-[0_30px_70px_-35px_rgba(15,23,42,.45),0_4px_14px_-8px_rgba(15,23,42,.18)] sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[32px] font-bold leading-[1.08] text-[#0F172A] sm:text-[40px]">Win-Win Pricing</h1>
              <p className="mt-1 text-[24px] font-medium leading-tight text-[#0F172A] sm:text-[30px]">
                Just <span className="mono whitespace-nowrap font-bold tracking-[-0.06em] text-[#087F65]">{pkr(price)}</span> / month
              </p>
            </div>
            <span className="rounded-full border border-amber-200 bg-[#FFF4E5] px-3 py-1 text-[11px] font-bold text-[#B45309]">
              Launch placeholder — final pricing owner confirm karega
            </span>
          </div>

          {/* Plan selector — Tab Pill Glide */}
          <div className="mt-6">
            <GlideTabs
              label="Choose plan"
              dark
              value={plan.id}
              onChange={(id) => setPlan(plans.find((x) => x.id === id) || plans[1])}
              options={plans.map((p) => ({
                value: p.id,
                label: <>{p.name}{p.pop && <span className="ml-2 rounded-full bg-[#087F65] px-2 py-0.5 text-[10px] font-bold text-white">Most Popular</span>}</>,
              }))}
            />
          </div>

          {/* Calculator */}
          <VelocityTilt className="mt-5 rounded-[18px] border border-[#E7ECEF] bg-white p-5 shadow-[0_18px_40px_-30px_rgba(15,23,42,.45)] sm:p-6">
            <div className="grid items-center gap-7 md:grid-cols-[1fr_1.1fr]">
              <div>
                <p className="text-[15px] font-semibold text-[#0F172A]">{plan.name} includes</p>
                <ul className="mt-3 space-y-2 text-sm text-[#334155]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2"><span className="font-bold text-[#087F65]">✓</span>{f}</li>
                  ))}
                </ul>
              </div>

              {/* Single selected price display */}
              <div className="rounded-[18px] border-2 border-[#087F65] bg-[#F7FCFA] px-6 py-5 text-center shadow-[0_18px_36px_-24px_rgba(8,127,101,.65)]">
                <GlideTabs
                  label="Billing cycle"
                  value={cycle}
                  onChange={setCycle}
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "annual", label: <>Annual <span className="ml-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#087F65]">Save 20%</span></> },
                  ]}
                />
                <p key={`${plan.id}-${cycle}`} className="pop-in mono mt-4 whitespace-nowrap text-[clamp(30px,6vw,42px)] font-bold leading-none tracking-[-0.05em] text-[#0F172A]">
                  {pkr(price)}
                  {cycle === "annual" && <s className="ml-2 align-middle text-[15px] font-medium text-[#94A3B8]">{plan.monthly.toLocaleString("en-PK")}</s>}
                </p>
                <p className="mt-2 text-[13px] text-[#64748B]">
                  per month, billed {cycle}{cycle === "annual" ? ` — ${pkr(total)} once a year` : ""}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-[#EEF2F5] pt-5">
              <div className="min-w-40">
                <p className="text-[15px] font-bold text-[#0F172A]">
                  Total:{" "}
                  <span className="mono whitespace-nowrap tracking-[-0.04em] text-[#087F65]">
                    {pkr(total)}/{cycle === "monthly" ? "Month" : "Year"}
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  {cycle === "annual"
                    ? `Save ${pkr(annualSaving)} a year with the Annual Plan`
                    : `Switch to annual and save ${pkr(annualSaving)} a year`}
                </p>
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setMsg(""); setPayOpen(true); }}
                  className="min-h-11 rounded-xl border border-[#087F65] bg-white px-5 font-bold text-[#087F65] transition hover:-translate-y-0.5 hover:bg-[#ECFDF5]"
                >
                  Pay &amp; submit receipt
                </button>
                <Magnetic>
                  <ProgressButton
                    type="button"
                    busy={trialBusy}
                    done={trialDone}
                    busyLabel="Starting trial…"
                    doneLabel="Trial active ✓"
                    onClick={startTrial}
                    className="min-h-11 rounded-xl bg-[linear-gradient(90deg,#087F65,#0A9B78)] px-6 font-bold text-white shadow-[0_16px_30px_-16px_rgba(8,127,101,.85)]"
                  >
                    Start 7-Day Free Trial
                  </ProgressButton>
                </Magnetic>
              </div>
            </div>
          </VelocityTilt>
          {msg && !payOpen && <p className="mt-4 text-sm font-semibold text-[#087F65]">{msg}</p>}
          <p className="mt-4 text-[12px] leading-relaxed text-[#64748B]">
            Prices are launch placeholders — final pricing owner confirm karega before charging. Payment Raast / JazzCash / EasyPaisa / bank se manual hai; receipt admin verify karta hai.
            {!user && <> Pehle <Link className="font-bold text-[#087F65]" href="/signup">account banayein</Link>.</>}
          </p>
        </div>
      </section>

      {payOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setPayOpen(false)}
        >
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Pay for ${plan.name}`}
            className="card max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[22px] p-6"
          >
            <h3 className="text-lg font-bold">
              Pay for {plan.name} — <span className="tabular-data">{pkr(total)}</span>
            </h3>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {plan.name} plan — <span className="mono">{pkr(price)}</span>/month, billed {cycle}
              {cycle === "annual" ? " (12 months)" : ""}. Placeholder pricing — final pricing owner confirm karega.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label>Method</label>
                <select name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="raast">Raast</option>
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">EasyPaisa</option>
                  <option value="bank">Bank Transfer</option>
                </select>
              </div>
              <p className="rounded-md border border-line bg-canvas p-3 text-sm">
                {payDetails[method]
                  ? <>Is par payment bhejein: <b className="mono">{payDetails[method]}</b></>
                  : <>Payment account details owner ki taraf se abhi set nahi hain — payment bhejne se pehle WhatsApp par confirm karein. Koi number yahan invent nahi kiya gaya.</>}
              </p>
              <div><label>Transaction reference</label><input name="reference" required minLength={4} /></div>
              <div>
                <label>Receipt upload (JPG/PNG/WebP/PDF, max 5MB)</label>
                <input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,.pdf" />
              </div>
            </div>
            {msg && <p className="mt-3 text-sm font-semibold text-emerald2">{msg}</p>}
            <div className="mt-5 flex gap-2">
              <ProgressButton className="btn flex-1" busy={busy} busyLabel="Submitting…">Submit for verification</ProgressButton>
              <button type="button" className="btn-ghost" onClick={() => setPayOpen(false)}>Close</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
