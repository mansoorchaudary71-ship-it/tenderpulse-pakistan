"use client";
import { getSupabase } from "@/lib/supabase/client";
import { demoGet, demoSet } from "@/lib/demo-store";

/* PEC specialization codes (SRS §7), seeded from Annex-E1 of the
   official PEC Registration Policy 2017, amended up to 28 June 2024,
   checked 2027-01-01. An admin may update a row from a newer official
   PEC source. Demo = admin browser store; live = pec_codes table
   (public read, admin write). */
export type PecCodeEntry = {
  code: string; name: string; description: string;
  sourceUrl: string; effectiveFrom: string; note: string;
};
export const PEC_CODES_KEY = "tp-admin-pec-codes";
export const PEC_CODES_SOURCE_URL =
  "https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf";
const OFFICIAL_CODES: Array<[string, string]> = [
  ["CE01", "Road and Pavement, Drainage & Retaining Structure, Signcraft Installation"],
  ["CE02", "Bridge Structures, Piling"],
  ["CE03", "Marine Structures, Dredging, Underwater Works"],
  ["CE04", "Dams/Water Retaining Structures, Irrigation & Flood Control Systems"],
  ["CE05", "Offshore Works"],
  ["CE06", "Tunneling and Underpinning"],
  ["CE07", "Railways Tracks"],
  ["CE08", "Oil and Gas Pipe Lines"],
  ["CE09", "Sewerage Works and Water Supply"],
  ["CE10", "General Civil Engineering Works"],
  ["CE11", "Any work not covered in the above description of works"],
  ["BC01", "Prefabricated Buildings and Steel Framed Buildings and Industrial Plants"],
  ["BC02", "Restoration and Conservation"],
  ["BC03", "High Rise Buildings (Ground plus 04 Storeys)"],
  ["BC04", "Any work not covered in the above description of works"],
  ["ME01", "HVAC"],
  ["ME02", "Fire Prevention and Protection System"],
  ["ME03", "Lifts and Escalators, Compressor Generators"],
  ["ME04", "Building Automation System"],
  ["ME05", "Workshop, Mill, Quarry System"],
  ["ME06", "Specialized Fabrication and Treatment"],
  ["ME07", "Any work not covered in the above description of works"],
  ["EE01", "Sound System"],
  ["EE02", "Security, Safety Surveillance System"],
  ["EE03", "Building Automation System and Energy Generation System"],
  ["EE04", "Low Voltage Installation"],
  ["EE05", "High Voltage Installation"],
  ["EE06", "Specialized Lighting System"],
  ["EE07", "Telecommunication Installation"],
  ["EE08", "External Telecommunication Works"],
  ["EE09", "IT & Software Engineering"],
  ["EE10", "Miscellaneous Specialized Electrical Works"],
  ["EE11", "Any work not covered in the above description of works"],
];
export const emptyPecCode = (code = ""): PecCodeEntry => ({
  code, name: "", description: "", sourceUrl: "", effectiveFrom: "", note: "",
});
export const seedPecCodes = (): PecCodeEntry[] => OFFICIAL_CODES.map(([code, name]) => ({
  code, name, description: "", sourceUrl: PEC_CODES_SOURCE_URL,
  effectiveFrom: "2024-06-28",
  note: "PEC Registration Policy 2017 Annex-E1, amended up to 28 June 2024; checked 2027-01-01.",
}));
/** Verified only with an entered name AND an official source link —
    same rule as PEC limits and award winners. */
export const pecCodeVerified = (e: PecCodeEntry) =>
  !!e.code.trim() && !!e.name.trim() && /^https?:\/\//i.test(e.sourceUrl || "");

export function loadPecCodesLocal(): PecCodeEntry[] {
  const stored = demoGet<PecCodeEntry[]>(PEC_CODES_KEY, []);
  const merged = seedPecCodes().map((e) => {
    const hit = stored.find((s) => s.code === e.code);
    return hit && pecCodeVerified(hit) ? { ...e, ...hit } : e;
  });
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
  const merged = seedPecCodes().map((e) => {
    const hit = live.find((l) => l.code === e.code);
    return hit && pecCodeVerified(hit) ? hit : e;
  });
  for (const l of live) if (!merged.some((m) => m.code === l.code)) merged.push(l);
  return merged;
}

/* CSV import/export (Admin): columns code,name,description,source_url,
   effective_from,note. Import only stages rows in the editor — the admin
   reviews and clicks Save; a row still shows verified only with name +
   official source. Parsing handles quoted fields/commas/newlines. */
export const pecCodeCsvRows = (rows: PecCodeEntry[]) => rows.map((r) => ({
  code: r.code, name: r.name, description: r.description,
  source_url: r.sourceUrl, effective_from: r.effectiveFrom, note: r.note,
  verified: pecCodeVerified(r) ? "yes" : "no",
}));
/** Quoted-field CSV table parser shared by PEC codes/limits import. */
export function parseCsvTable(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const table: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) table.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) table.push(row);
  return table;
}
export function parsePecCodesCsv(text: string): { rows: PecCodeEntry[]; errors: string[] } {
  const table = parseCsvTable(text);
  if (!table.length) return { rows: [], errors: ["CSV is empty."] };
  const head = table[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const idx = (names: string[]) => head.findIndex((h) => names.includes(h));
  const ci = idx(["code", "pec_code"]); if (ci < 0) return { rows: [], errors: ["CSV needs a code column (header: code,name,description,source_url,effective_from,note)."] };
  const ni = idx(["name", "official_name"]), di = idx(["description", "scope"]),
    si = idx(["source_url", "sourceurl", "source", "url"]), ei = idx(["effective_from", "effectivefrom", "effective_date"]),
    oi = idx(["note", "notes"]);
  const rows: PecCodeEntry[] = [], errors: string[] = [], seen = new Set<string>();
  table.slice(1).forEach((cells, n) => {
    const get = (i: number) => (i >= 0 ? (cells[i] || "").trim() : "");
    const code = get(ci).toUpperCase();
    if (!code) { errors.push(`Line ${n + 2}: missing code, skipped.`); return; }
    if (seen.has(code)) { errors.push(`Line ${n + 2}: duplicate code ${code}, skipped.`); return; }
    seen.add(code);
    const sourceUrl = get(si), effectiveFrom = get(ei);
    if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) errors.push(`Line ${n + 2} (${code}): source_url is not a URL — row imported but stays unverified.`);
    if (effectiveFrom && !/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) errors.push(`Line ${n + 2} (${code}): effective_from should be YYYY-MM-DD.`);
    rows.push({ code, name: get(ni), description: get(di), sourceUrl, effectiveFrom, note: get(oi) });
  });
  return { rows, errors };
}
export function mergePecCodeImport(current: PecCodeEntry[], imported: PecCodeEntry[]) {
  const next = [...current]; let added = 0, updated = 0;
  for (const r of imported) {
    const i = next.findIndex((x) => x.code.toUpperCase() === r.code);
    if (i >= 0) { next[i] = { ...next[i], ...r }; updated++; } else { next.push(r); added++; }
  }
  return { rows: next, added, updated };
}
