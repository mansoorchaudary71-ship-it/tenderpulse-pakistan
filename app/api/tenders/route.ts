import { NextResponse } from "next/server";
import { tenders, sampleNote } from "@/lib/data";
import { API_HEADERS, clientIp, rateLimit } from "@/lib/security";
import { redactTenders } from "@/lib/entitlements";
import { resolveEntitlement } from "@/lib/supabase/entitlement";
import { demoMode, serviceClient } from "@/lib/supabase/server";

const COLUMNS =
  "id,source,province,district,department,title,title_urdu,category,pec_category,pec_codes," +
  "estimated_cost,cdr_percent,tender_fee,closing_at,opening_at,status,scope,cutout_url,raw_url," +
  "nit_number,pre_bid_at,published_at,newspaper_name,newspaper_edition,newspaper_page," +
  "confidence_score,verification_status,duplicate_group_id,submission_method,updated_at";

/** Tender list with server-side entitlement gate (SRS §6): estimated cost,
    CDR, fee and cutout are null unless trial/subscription/org seat/staff. */
export async function GET(req: Request) {
  if (!rateLimit(clientIp(req), 60))
    return NextResponse.json({ error: "rate limited" }, { status: 429, headers: API_HEADERS });
  const ent = await resolveEntitlement(req);

  if (!demoMode) {
    const svc = serviceClient();
    if (svc) {
      const { data, error } = await svc.from("tenders").select(COLUMNS)
        .order("closing_at", { ascending: true }).limit(500);
      if (!error && data) {
        return NextResponse.json(
          { sample: false, entitlement: ent.entitled ? "full" : "blurred", via: ent.via,
            tenders: redactTenders(data as unknown as Record<string, unknown>[], ent.entitled) },
          { headers: API_HEADERS });
      }
      // Schema not re-run yet (canonical columns missing): fall through to
      // the preview set rather than erroring, still gated.
    }
  }
  return NextResponse.json(
    { sample: true, note: sampleNote, entitlement: ent.entitled ? "full" : "blurred", via: ent.via,
      tenders: redactTenders(tenders as unknown as Record<string, unknown>[], ent.entitled) },
    { headers: API_HEADERS });
}
