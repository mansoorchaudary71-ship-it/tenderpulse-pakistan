"use client";
import { useEffect, useState } from "react";
import { mfaState, enrollTotp, verifyTotp, type MfaState } from "@/lib/mfa";

/** Two-factor authentication (TOTP) enrolment + step-up. Required for
 *  admin access once REQUIRE_ADMIN_MFA=true is set on the server. */
export default function MfaPanel() {
  const [state, setState] = useState<MfaState | null>(null);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const refresh = () => mfaState().then(setState).catch((e) => setMsg(String(e?.message || e)));
  useEffect(() => { refresh(); }, []);
  if (!state) return <section className="card p-5"><h2 className="text-lg font-bold">Two-factor authentication</h2><p className="mt-1 text-sm text-muted">Checking…</p></section>;
  async function startEnroll() {
    setMsg("");
    try { const d = await enrollTotp(); setEnroll({ id: d.id, qr: d.totp.qr_code, secret: d.totp.secret }); }
    catch (e: any) { setMsg(e?.message || "Enrolment failed."); }
  }
  async function confirm(factorId: string) {
    setMsg("");
    try { await verifyTotp(factorId, code); setCode(""); setEnroll(null); setMsg("Two-factor authentication is active for this session (AAL2)."); refresh(); }
    catch (e: any) { setMsg(e?.message || "Code did not verify — check the authenticator app and try again."); }
  }
  const needsStepUp = state.enrolled && state.currentLevel !== "aal2";
  return (
    <section className="card p-5" id="mfa">
      <h2 className="text-lg font-bold">Two-factor authentication (admin MFA)</h2>
      <p className="mt-1 text-sm text-muted">
        Staff and admin accounts should enrol an authenticator app (TOTP). Once the server sets
        <span className="mono"> REQUIRE_ADMIN_MFA=true</span>, admin pages and payment approvals require a verified code (AAL2).
      </p>
      {state.demo
        ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm">MFA enrolment activates once Supabase keys are connected — nothing to enrol in this preview.</p>
        : <>
          <p className="mt-3 text-sm">
            Status: <b>{state.enrolled ? "Enrolled" : "Not enrolled"}</b>
            {state.currentLevel && <> · session level <span className="mono">{state.currentLevel}</span></>}
          </p>
          {!state.enrolled && !enroll && <button type="button" className="btn mt-3" onClick={startEnroll}>Set up authenticator app</button>}
          {enroll && <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]">
            {/* Supabase returns an SVG data URI for the QR code */}
            <img src={enroll.qr} alt="Scan this QR code with your authenticator app" className="h-44 w-44 rounded-xl border border-line bg-white p-2" />
            <div>
              <p className="text-sm">Scan the QR code, or enter this secret manually:</p>
              <p className="mono mt-1 break-all rounded-lg bg-slate-50 p-2 text-xs">{enroll.secret}</p>
              <label className="mt-3 block">6-digit code
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" />
              </label>
              <button type="button" className="btn mt-3" disabled={code.length !== 6} onClick={() => confirm(enroll.id)}>Verify &amp; enable</button>
            </div>
          </div>}
          {needsStepUp && state.verifiedFactorId && <div className="mt-4">
            <label className="block max-w-xs">Authenticator code (step-up for admin access)
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" />
            </label>
            <button type="button" className="btn mt-3" disabled={code.length !== 6}
              onClick={() => confirm(state.verifiedFactorId!)}>Verify code</button>
          </div>}
        </>}
      {msg && <p className="mt-3 rounded-xl bg-[#F0FAF6] p-3 text-sm" role="status">{msg}</p>}
    </section>
  );
}
