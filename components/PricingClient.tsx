"use client";
import { useEffect, useMemo, useState } from "react";
import { apiPath } from "@/lib/match";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { track } from "@/lib/analytics";
import { loadPlanConfig } from "@/lib/plans";
import { GlideTabs, Magnetic, ProgressButton, VelocityTilt } from "@/components/Transitions";

/*
  Win-Win pricing calculator (reference-card layout, TenderPulse identity).
  Rates are LAUNCH PLACEHOLDERS per plan — the owner confirms final
  pricing before any real charging. No payment account number is invented.
*/
/* Feature lists are product copy; prices/names/active come live from
   Admin `plan_config` (lib/plans.ts), placeholders only as fallback. */
const planFeatures: Record<string, { pop: boolean; features: string[] }> = {
  starter: { pop: false, features: ["1 province", "Daily email digest", "CDR calculator"] },
  pro: { pop: true, features: ["All provinces + newspapers", "WhatsApp alerts", "Bid Room + BOQ tools", "Corrigendum tracking"] },
  enterprise: { pop: false, features: ["Whole firm team included", "Priority alerts", "Admin support", "Department intelligence"] },
};
type Plan = { id: string; name: string; monthly: number; annual: number; pop: boolean; features: string[] };
const placeholderPlans: Plan[] = [
  { id: "starter", name: "Starter", monthly: 2999, annual: 2399, ...planFeatures.starter },
  { id: "pro", name: "Pro Contractor", monthly: 5999, annual: 4799, ...planFeatures.pro },
  { id: "enterprise", name: "Enterprise", monthly: 14999, annual: 11999, ...planFeatures.enterprise },
];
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
  const [plans, setPlans] = useState<Plan[]>(placeholderPlans);
  const [planSource, setPlanSource] = useState<"live" | "browser" | "placeholder">("placeholder");
  const [plan, setPlan] = useState<Plan>(placeholderPlans[1]);
  useEffect(() => {
    loadPlanConfig().then(({ plans: rows, source }) => {
      const active = rows.filter((r) => r.active).map((r) => ({
        id: r.plan, name: r.name, monthly: r.monthly, annual: r.annualMonthly,
        ...(planFeatures[r.plan] || { pop: false, features: [] }),
      }));
      if (!active.length) return;
      setPlans(active); setPlanSource(source);
      setPlan((cur) => active.find((x) => x.id === cur.id) || active.find((x) => x.pop) || active[0]);
    }).catch(() => { /* placeholders stay */ });
  }, []);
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
      setTrialDone(true); setMsg("Trial activated (in this browser only). Open the dashboard.");
      return;
    }
    const token = await accessToken();
    const r = await fetch(apiPath("/api/trial"), { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setTrialDone(true); setMsg(r.ok ? "Your 7-day free trial is now active." : (j.error || "Trial could not be activated."));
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
    setMsg("Payment proof saved in this browser; approve it on the admin page to test the flow. Live receipt upload will work once Supabase keys are connected.");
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
        else setMsg("Receipt submitted. Your subscription will activate after admin verification.");
      } else setMsg(j.error || "Submission failed — check the reference and try again.");
    } finally { setBusy(false); }
  }

  return (
    <div>
      {subscription && (
        <p className="card mb-4 p-4 text-sm">
          Your subscription: <b>{subscription.plan}</b> — {subscription.status}
          {subscription.trial_ends_at ? ` (trial ends ${new Date(subscription.trial_ends_at).toLocaleDateString("en-PK")})` : ""}
        </p>
      )}

      {/* Win-Win card on a soft abstract backdrop, like the reference */}
      <section className="relative overflow-hidden rounded-[22px] border border-[#E7ECF3] bg-[linear-gradient(160deg,#FCF3E2,#F5F7FB_55%,#EEF3FE)] px-2 py-4 sm:rounded-[28px] sm:px-8 sm:py-12">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-32 h-80 w-80 rounded-full bg-white/70 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-16 h-96 w-96 rounded-full bg-[#E6F5F3]/80 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-10 h-64 w-[560px] -translate-x-1/2 rounded-[100%] bg-white/50 blur-2xl" />

        <div className="relative mx-auto w-full max-w-4xl rounded-[20px] bg-white p-4 shadow-[0_30px_70px_-35px_rgba(28,43,67,.45),0_4px_14px_-8px_rgba(28,43,67,.18)] sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[30px] font-bold leading-[1.08] text-[#1C2B43] sm:text-[40px]">Win-Win Pricing</h1>
              <p className="mt-1 text-[21px] font-medium leading-tight text-[#1C2B43] min-[430px]:text-[24px] sm:text-[30px]">
                Just <span className="mono whitespace-nowrap font-bold tracking-[-0.06em] text-[#2458D9]">{pkr(price)}</span> / month
              </p>
            </div>
            <span className="w-full rounded-2xl border border-amber-200 bg-[#FCF3E2] px-3 py-2 text-[11px] font-bold leading-snug text-[#E5A23B] sm:w-auto sm:rounded-full sm:py-1">
              {planSource === "live" ? "Prices from live plan configuration" : "Launch placeholder — final pricing to be confirmed by the owner"}
            </span>
          </div>

          {/* Plan selector — Tab Pill Glide */}
          <div className="mt-6">
            <GlideTabs
              label="Choose plan"
              dark
              value={plan.id}
              onChange={(id) => setPlan(plans.find((x) => x.id === id) || plans[0])}
              options={plans.map((p) => ({
                value: p.id,
                label: <span className="flex min-w-0 flex-col items-center gap-0.5 sm:flex-row sm:gap-2"><span>{p.name}</span>{p.pop && <span className="rounded-full bg-[#2458D9] px-1.5 py-px text-[9px] font-bold leading-tight text-white sm:px-2 sm:py-0.5 sm:text-[10px]">Most Popular</span>}</span>,
              }))}
            />
          </div>

          {/* Calculator */}
          <VelocityTilt className="mt-5 rounded-[18px] border border-[#E7ECF3] bg-white p-4 shadow-[0_18px_40px_-30px_rgba(28,43,67,.45)] sm:p-6">
            <div className="grid min-w-0 items-center gap-6 md:grid-cols-[1fr_1.1fr]">
              <div>
                <p className="text-[15px] font-semibold text-[#1C2B43]">{plan.name} includes</p>
                <ul className="mt-3 space-y-2 text-sm text-[#2458D9]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2"><span className="font-bold text-[#2458D9]">✓</span>{f}</li>
                  ))}
                </ul>
              </div>

              {/* Single selected price display */}
              <div className="min-w-0 rounded-[18px] border-2 border-[#2458D9] bg-[#E6F5F3] px-3 py-5 text-center shadow-[0_18px_36px_-24px_rgba(75,145,216,.65)]">
                <GlideTabs
                  label="Billing cycle"
                  value={cycle}
                  onChange={setCycle}
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "annual", label: <span className="flex items-center gap-1">Annual <span className="rounded-full bg-[#EEF3FE] px-1.5 py-0.5 text-[9px] font-bold text-[#2458D9] min-[430px]:px-2 min-[430px]:text-[10px]">Save 20%</span></span> },
                  ]}
                />
                <p key={`${plan.id}-${cycle}`} className="pop-in mono mt-4 whitespace-nowrap text-[clamp(28px,8vw,42px)] font-bold leading-none tracking-[-0.05em] text-[#1C2B43]">
                  {pkr(price)}
                  {cycle === "annual" && <s className="ml-2 align-middle text-[15px] font-medium text-[#526176]">{plan.monthly.toLocaleString("en-PK")}</s>}
                </p>
                <p className="mt-2 text-[13px] text-[#356DF3]">
                  per month, billed {cycle}{cycle === "annual" ? ` — ${pkr(total)} once a year` : ""}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4 border-t border-[#E7ECF3] pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
              <div className="min-w-40">
                <p className="text-[15px] font-bold text-[#1C2B43]">
                  Total:{" "}
                  <span className="mono whitespace-nowrap tracking-[-0.04em] text-[#2458D9]">
                    {pkr(total)}/{cycle === "monthly" ? "Month" : "Year"}
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] text-[#356DF3]">
                  {cycle === "annual"
                    ? `Save ${pkr(annualSaving)} a year with the Annual Plan`
                    : `Switch to annual and save ${pkr(annualSaving)} a year`}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => { setMsg(""); setPayOpen(true); }}
                  className="min-h-12 w-full rounded-xl border border-[#2458D9] bg-white px-5 font-bold text-[#2458D9] transition hover:-translate-y-0.5 hover:bg-[#EEF3FE] sm:min-h-11 sm:w-auto"
                >
                  Pay &amp; submit receipt
                </button>
                <Magnetic className="block w-full sm:inline-block sm:w-auto">
                  <ProgressButton
                    type="button"
                    busy={trialBusy}
                    done={trialDone}
                    busyLabel="Starting trial…"
                    doneLabel="Trial active ✓"
                    onClick={startTrial}
                    className="min-h-12 w-full rounded-xl bg-[linear-gradient(90deg,#2458D9,#4B91D8)] px-6 font-bold text-white shadow-[0_16px_30px_-16px_rgba(75,145,216,.85)] sm:min-h-11 sm:w-auto"
                  >
                    Start 7-Day Free Trial
                  </ProgressButton>
                </Magnetic>
              </div>
            </div>
          </VelocityTilt>
          {msg && !payOpen && <p className="mt-4 text-sm font-semibold text-[#2458D9]">{msg}</p>}
          <p className="mt-4 text-[12px] leading-relaxed text-[#356DF3]">
            Prices are launch placeholders — final pricing will be confirmed by the owner before charging. Payment is manual via Raast / JazzCash / EasyPaisa / bank; an admin verifies each receipt.
            {!user && <> First, <Link className="font-bold text-[#2458D9]" href="/signup">create an account</Link>.</>}
          </p>
        </div>
      </section>

      {payOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4"
          onClick={() => setPayOpen(false)}
        >
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Pay for ${plan.name}`}
            className="card max-h-[94dvh] w-full min-w-0 max-w-md overflow-y-auto overscroll-contain rounded-[22px] p-5 sm:p-6"
          >
            <h3 className="text-lg font-bold leading-snug">Pay for {plan.name} <span className="tabular-data block text-[#2458D9] sm:inline">{pkr(total)}</span></h3>
            <p className="mt-1 text-[13px] text-[#356DF3]">
              {plan.name} plan — <span className="mono">{pkr(price)}</span>/month, billed {cycle}
              {cycle === "annual" ? " (12 months)" : ""}. Placeholder pricing — final pricing to be confirmed by the owner.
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
                  ? <>Send payment to: <b className="mono">{payDetails[method]}</b></>
                  : <>Payment account details have not been set by the owner yet — please confirm on WhatsApp before sending payment. No number has been invented here.</>}
              </p>
              <div><label>Transaction reference</label><input name="reference" required minLength={4} /></div>
              <div>
                <label>Receipt upload (JPG/PNG/WebP/PDF, max 5MB)</label>
                <input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,.pdf" className="min-w-0 text-sm file:mr-2 file:max-w-[45%] file:truncate" />
              </div>
            </div>
            {msg && <p className="mt-3 text-sm font-semibold text-emerald2">{msg}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
              <ProgressButton className="btn min-h-12 w-full flex-1 sm:min-h-11" busy={busy} busyLabel="Submitting…">Submit for verification</ProgressButton>
              <button type="button" className="btn-ghost min-h-12 w-full sm:min-h-11 sm:w-auto" onClick={() => setPayOpen(false)}>Close</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
