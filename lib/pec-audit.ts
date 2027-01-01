"use client";
import { demoGet, demoSet } from "@/lib/demo-store";
import type { PecLimit } from "@/lib/pec-limits";
import { pecLimitVerified } from "@/lib/pec-limits";
import type { PecCodeEntry } from "@/lib/pec-codes";
import { pecCodeVerified } from "@/lib/pec-codes";

/* PEC verified-entry audit log (SRS §7/§10): every Save of PEC limits
   or codes diffs against the previously stored rows and appends one
   entry per changed field — who/when is the admin session, values are
   exactly what was entered (never invented). Browser store in demo;
   live also inserts into pec_entry_audit (admin read/write RLS). */
export type PecAuditEntry = {
  id: string; at: string; kind: "limit" | "code"; key: string;
  field: string; before: string; after: string; verifiedAfter: boolean;
};
export const PEC_AUDIT_KEY = "tp-admin-pec-audit";
export const loadPecAudit = () => demoGet<PecAuditEntry[]>(PEC_AUDIT_KEY, []);
export function appendPecAudit(entries: PecAuditEntry[]): PecAuditEntry[] {
  if (!entries.length) return loadPecAudit();
  const next = [...entries, ...loadPecAudit()].slice(0, 500);
  demoSet(PEC_AUDIT_KEY, next); return next;
}
const mk = (kind: "limit" | "code", key: string, field: string, before: unknown, after: unknown, verifiedAfter: boolean): PecAuditEntry => ({
  id: `pec-audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  at: new Date().toISOString(), kind, key, field,
  before: before == null || before === "" ? "—" : String(before),
  after: after == null || after === "" ? "—" : String(after), verifiedAfter,
});
export function diffPecLimits(before: PecLimit[], after: PecLimit[]): PecAuditEntry[] {
  const out: PecAuditEntry[] = [];
  for (const a of after) {
    const b = before.find((x) => x.category === a.category);
    const fields: [string, unknown, unknown][] = [
      ["limit_pkr", b?.limitPkr, a.limitPkr], ["no_limit", b?.noLimit, a.noLimit],
      ["source_url", b?.sourceUrl, a.sourceUrl], ["effective_from", b?.effectiveFrom, a.effectiveFrom],
      ["note", b?.note, a.note],
    ];
    for (const [f, x, y] of fields) if (String(x ?? "") !== String(y ?? ""))
      out.push(mk("limit", a.category, f, x, y, pecLimitVerified(a)));
  }
  return out;
}
export function diffPecCodes(before: PecCodeEntry[], after: PecCodeEntry[]): PecAuditEntry[] {
  const out: PecAuditEntry[] = [];
  for (const a of after) {
    const b = before.find((x) => x.code.toUpperCase() === a.code.toUpperCase());
    const fields: [string, unknown, unknown][] = [
      ["name", b?.name, a.name], ["description", b?.description, a.description],
      ["source_url", b?.sourceUrl, a.sourceUrl], ["effective_from", b?.effectiveFrom, a.effectiveFrom],
      ["note", b?.note, a.note],
    ];
    for (const [f, x, y] of fields) if (String(x ?? "") !== String(y ?? ""))
      out.push(mk("code", a.code.toUpperCase(), f, x, y, pecCodeVerified(a)));
  }
  for (const b of before) if (b.code.trim() && !after.some((a) => a.code.toUpperCase() === b.code.toUpperCase()))
    out.push(mk("code", b.code.toUpperCase(), "removed", b.name || b.code, "", false));
  return out;
}
export const pecAuditCsvRows = (rows: PecAuditEntry[]) => rows.map((r) => ({
  At: r.at, Kind: r.kind, Key: r.key, Field: r.field, Before: r.before, After: r.after,
  VerifiedAfter: r.verifiedAfter ? "yes" : "no",
}));
