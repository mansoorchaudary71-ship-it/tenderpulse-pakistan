import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

/** Normalized JazzCash/EasyPaisa webhook contract (SRS Phase 2).
    The merchant integration maps provider callbacks to this shape and
    signs the raw JSON body with HMAC-SHA256 (hex or base64) using
    PAYMENT_GATEWAY_WEBHOOK_SECRET. No merchant credentials are in code. */
export const gatewayWebhookSchema = z.object({
  provider: z.enum(["jazzcash", "easypaisa"]),
  eventId: z.string().trim().min(4).max(120),
  reference: z.string().trim().min(4).max(120),
  userId: z.string().uuid(),
  plan: z.enum(["starter", "pro", "enterprise"]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
  amount: z.number().positive().max(10_000_000),
  status: z.enum(["succeeded", "failed", "pending", "refunded"]),
}).strict();
export type GatewayWebhook = z.infer<typeof gatewayWebhookSchema>;

export function verifyGatewaySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const clean = signature.trim().replace(/^sha256=/i, "");
  const digest = createHmac("sha256", secret).update(rawBody).digest();
  const candidates = [digest.toString("hex"), digest.toString("base64")];
  return candidates.some((expected) => {
    const a = Buffer.from(clean), b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export function subscriptionEnd(cycle: "monthly" | "annual", from = new Date()): string {
  return new Date(from.getTime() + (cycle === "annual" ? 365 : 30) * 864e5).toISOString();
}
