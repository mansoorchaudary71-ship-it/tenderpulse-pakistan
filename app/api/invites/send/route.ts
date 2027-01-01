import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { z } from "zod";
import { demoMode, userFromRequest } from "@/lib/supabase/server";
import { API_HEADERS, clientIp, rateLimit, sameOrigin } from "@/lib/security";
import { siteUrl } from "@/lib/site-url";

const schema = z.object({
  organizationId: z.string().uuid(),
  email: z.string().trim().email().max(160),
  token: z.string().min(16).max(200),
}).strict();

/** Send a team invite through Resend, gated by RESEND_API_KEY +
    DIGEST_FROM_EMAIL (verified sending domain). The plaintext token is
    never stored: it must hash-match the pending organization_invites row,
    and the caller must own/administer that organization. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403, headers: API_HEADERS });
  if (!rateLimit(clientIp(req), 10)) return NextResponse.json({ error: "rate limited" }, { status: 429, headers: API_HEADERS });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid invite" }, { status: 400, headers: API_HEADERS });
  if (demoMode) return NextResponse.json({ ok: true, demo: true, sent: false, note: "Invite email activates after deploy and Resend domain setup." }, { headers: API_HEADERS });
  const { svc, user } = await userFromRequest(req);
  if (!svc) return NextResponse.json({ error: "Supabase service key not configured" }, { status: 503, headers: API_HEADERS });
  if (!user) return NextResponse.json({ error: "login required" }, { status: 401, headers: API_HEADERS });

  const { data: org } = await svc.from("organizations").select("id,name,owner_id")
    .eq("id", parsed.data.organizationId).maybeSingle();
  if (!org) return NextResponse.json({ error: "organization not found" }, { status: 404, headers: API_HEADERS });
  let allowed = org.owner_id === user.id;
  if (!allowed) {
    const { data: member } = await svc.from("organization_members").select("role")
      .eq("organization_id", org.id).eq("user_id", user.id).maybeSingle();
    allowed = ["owner", "admin"].includes(member?.role || "");
  }
  if (!allowed) return NextResponse.json({ error: "organization admin only" }, { status: 403, headers: API_HEADERS });

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const { data: invite } = await svc.from("organization_invites")
    .select("id,email,role,status,expires_at")
    .eq("organization_id", org.id).eq("token_hash", tokenHash).maybeSingle();
  if (!invite || invite.status !== "pending" ||
      invite.email.toLowerCase() !== parsed.data.email.toLowerCase() ||
      (invite.expires_at && new Date(invite.expires_at) < new Date())) {
    return NextResponse.json({ error: "invite is not pending or has expired" }, { status: 404, headers: API_HEADERS });
  }
  if (!process.env.RESEND_API_KEY || !process.env.DIGEST_FROM_EMAIL) {
    return NextResponse.json({ ok: true, sent: false, note: "Resend sending domain is not configured yet; share the invite link directly." }, { headers: API_HEADERS });
  }
  const link = `${siteUrl.replace(/\/$/, "")}/invite?token=${encodeURIComponent(parsed.data.token)}`;
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json", "Idempotency-Key": `invite:${invite.id}` },
    body: JSON.stringify({
      from: process.env.DIGEST_FROM_EMAIL, to: [invite.email],
      subject: `Join ${org.name} on TenderPulse Pakistan`,
      text: `You have been invited to join ${org.name} on TenderPulse Pakistan as ${invite.role}. Accept within 7 days: ${link}`,
      html: `<p>You have been invited to join <b>${org.name}</b> on TenderPulse Pakistan as ${invite.role}.</p><p><a href="${link}">Accept the invite</a> within 7 days.</p>`,
    }),
  }).catch(() => null);
  if (!resp?.ok) return NextResponse.json({ error: "invite email could not be sent" }, { status: 502, headers: API_HEADERS });
  return NextResponse.json({ ok: true, sent: true }, { headers: API_HEADERS });
}
