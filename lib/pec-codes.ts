"use client";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";
import { pecCodes } from "@/lib/data";

/* PEC specialization codes (SRS §7): code names/descriptions are NEVER
   invented in code. An admin enters each name from the official PEC
   list with its source URL + effective date (Admin → PEC codes); only
   then does Tools show it as verified. Until entry, codes honestly
   read "verify PEC list". Demo = admin browser store; live =
   pec_codes table (public read, admin write). */
export type PecCodeEntry = {
  code: string; name: string; description: string;
  sourceUrl: string; effectiveFrom: string; note: string;
};
export const PEC_CODES_KEY = "tp-admin-pec-codes";
export const emptyPecCode = (code = ""): PecCodeEntry => ({
  code, name: "", description: "", sourceUrl: "", effectiveFrom: "", note: "",
});
export const seedPecCodes = (): PecCodeEntry[] => pecCodes.map((c) => emptyPecCode(c.code));
/** Verified only with an entered name AND an official source link —
    same rule as PEC limits and award winners. */
export const pecCodeVerified = (e: PecCodeEntry) =>
  !!e.code.trim() && !!e.name.trim() && /^https?:\/\//i.test(e.sourceUrl || "");

export function loadPecCodesLocal(): PecCodeEntry[] {
  const stored = demoGet<PecCodeEntry[]>(PEC_CODES_KEY, []);
  const merged = seedPecCodes().map((e) => ({ ...e, ...(stored.find((s) => s.code === e.code) || {}) }));
  for (const s of stored) if (!merged.some((m) => m.code === s.code)) merged.push({ ...emptyPecCode(), ...s });
  return merged;
}
export function storePecCodesLocal(rows: PecCodeEntry[]) { demoSet(PEC_CODES_KEY, rows); }

export async function loadPecCodes(demo: boolean): Promise<PecCodeEntry[]> {
  const local = loadPecCodesLocal();
  if (demo) return local;
  const sb = getSupabase(); if (!sb) return local;
  const { data } = await sb.from("pec_codes")
    .select("code,name,description,source_url,effective_from,note").order("code");
  if (!data?.length) return local;
  const live = data.map((r: any) => ({
    code: r.code, name: r.name || "", description: r.description || "",
    sourceUrl: r.source_url || "", effectiveFrom: r.effective_from || "", note: r.note || "",
  }));
  const merged = seedPecCodes().map((e) => live.find((l) => l.code === e.code) || e);
  for (const l of live) if (!merged.some((m) => m.code === l.code)) merged.push(l);
  return merged;
}
