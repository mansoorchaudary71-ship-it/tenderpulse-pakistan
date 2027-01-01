/* Admin MFA prep (SRS §5/§10): Supabase TOTP factors.
   Enrolment + step-up challenge live here; enforcement is opt-in via
   REQUIRE_ADMIN_MFA=true (middleware + admin API) once staff enrol. */
import { getSupabase, isDemoMode } from "@/lib/supabase/client";

export type MfaState = {
  demo: boolean; enrolled: boolean; verifiedFactorId: string | null;
  currentLevel: string | null; nextLevel: string | null;
};

export async function mfaState(): Promise<MfaState> {
  if (isDemoMode) return { demo: true, enrolled: false, verifiedFactorId: null, currentLevel: null, nextLevel: null };
  const sb = getSupabase();
  if (!sb) return { demo: true, enrolled: false, verifiedFactorId: null, currentLevel: null, nextLevel: null };
  const [{ data: factors }, { data: aal }] = await Promise.all([
    sb.auth.mfa.listFactors(), sb.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const verified = (factors?.totp || []).find((f) => f.status === "verified");
  return {
    demo: false, enrolled: Boolean(verified), verifiedFactorId: verified?.id || null,
    currentLevel: aal?.currentLevel || null, nextLevel: aal?.nextLevel || null,
  };
}

export async function enrollTotp() {
  const sb = getSupabase(); if (!sb) throw new Error("Supabase keys not configured.");
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "TenderPulse admin" });
  if (error) throw error;
  return data; // { id, totp: { qr_code, secret, uri } }
}

export async function verifyTotp(factorId: string, code: string) {
  const sb = getSupabase(); if (!sb) throw new Error("Supabase keys not configured.");
  const { data: challenge, error: cErr } = await sb.auth.mfa.challenge({ factorId });
  if (cErr) throw cErr;
  const { error } = await sb.auth.mfa.verify({ factorId, challengeId: challenge.id, code: code.trim() });
  if (error) throw error;
}
