import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { z } from "zod";
import { userFromRequest } from "@/lib/supabase/server";
import { rateLimit, clientIp, sameOrigin, API_HEADERS } from "@/lib/security";

/** Accept an organization invite by token (SRS §5). Only the SHA-256
 *  hash is stored; the invited email must match the signed-in user,
 *  the invite must be pending and unexpired, and a seat must be free. */
const schema = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/) }).strict();

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403, headers: API_HEADERS });
  if (!rateLimit(clientIp(req), 10)) return NextResponse.json({ error: "Too many attempts" }, { status: 429, headers: API_HEADERS });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid invite link." }, { status: 400, headers: API_HEADERS });
  const { svc, user } = await userFromRequest(req);
  if (!svc) return NextResponse.json({ error: "Backend not configured yet." }, { status: 503, headers: API_HEADERS });
  if (!user?.email) return NextResponse.json({ error: "Log in with the invited email first." }, { status: 401, headers: API_HEADERS });
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const { data: invite } = await svc.from("organization_invites")
    .select("id,organization_id,email,role,status,expires_at").eq("token_hash", tokenHash).maybeSingle();
  if (!invite || invite.status !== "pending")
    return NextResponse.json({ error: "This invite link is not valid, or it was already used." }, { status: 404, headers: API_HEADERS });
  if (invite.expires_at && new Date(invite.expires_at) < new Date())
    return NextResponse.json({ error: "This invite link has expired — ask your team admin for a new one." }, { status: 410, headers: API_HEADERS });
  if (invite.email.toLowerCase() !== user.email.toLowerCase())
    return NextResponse.json({ error: "This invite was issued to a different email address." }, { status: 403, headers: API_HEADERS });
  const { data: org } = await svc.from("organizations")
    .select("id,name,seat_limit").eq("id", invite.organization_id).maybeSingle();
  if (!org) return NextResponse.json({ error: "Organization not found." }, { status: 404, headers: API_HEADERS });
  const { count } = await svc.from("organization_members")
    .select("user_id", { count: "exact", head: true }).eq("organization_id", org.id);
  if ((count || 0) >= (org.seat_limit || 5))
    return NextResponse.json({ error: "All seats on this plan are used — ask the owner to upgrade." }, { status: 409, headers: API_HEADERS });
  const { error: memberErr } = await svc.from("organization_members")
    .upsert({ organization_id: org.id, user_id: user.id, role: invite.role },
      { onConflict: "organization_id,user_id" });
  if (memberErr) return NextResponse.json({ error: memberErr.message }, { status: 500, headers: API_HEADERS });
  await svc.from("organization_invites")
    .update({ status: "accepted", accepted_at: new Date().toISOString(), accepted_by: user.id })
    .eq("id", invite.id);
  return NextResponse.json({ ok: true, organization: org.name, role: invite.role }, { headers: API_HEADERS });
}
