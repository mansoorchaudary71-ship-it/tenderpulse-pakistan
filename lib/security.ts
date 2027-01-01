import { z } from "zod";

/* OWASP pass (SRS §10): rate limiting, strict input schemas, same-origin
   checks on state-changing routes, no-store on API responses. */
const hits = new Map<string, { n: number; t: number }>();
export function rateLimit(ip: string, limit = 30, windowMs = 60000) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > windowMs) hits.delete(k);
  const h = hits.get(ip);
  if (!h || now - h.t > windowMs) { hits.set(ip, { n: 1, t: now }); return true; }
  h.n++; return h.n <= limit;
}

/** First hop of x-forwarded-for, shape-validated; never trust the raw header. */
export function clientIp(req: Request): string {
  const first = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return /^[0-9a-fA-F.:]{3,45}$/.test(first) ? first : "local";
}

/** CSRF defence for state-changing routes: Origin (when sent) must match Host. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients send no Origin; auth still required
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}

export const API_HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export const paymentSchema = z.object({
  plan: z.enum(["starter", "pro", "enterprise"]),
  method: z.enum(["raast", "jazzcash", "easypaisa", "bank"]),
  reference: z.string().trim().min(4).max(80).regex(/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/),
  amount: z.number().positive().max(10_000_000),
}).strict();

export const alertSchema = z.object({
  whatsapp: z.string().regex(/^\+?92[0-9]{10}$/),
  digestTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("12:00"),
  districts: z.array(z.string().trim().min(1).max(60)).max(30),
  minValue: z.number().nonnegative().max(1e12),
  maxValue: z.number().nonnegative().max(1e12),
  pecCodes: z.array(z.string().trim().max(12)).max(20),
  pecCategory: z.string().max(8).optional(),
  quietEnabled: z.boolean().default(false),
  quietStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("22:00"),
  quietEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("07:00"),
  frequency: z.enum(["instant", "daily", "weekly"]).default("instant"),
  emailOptIn: z.boolean().default(false),
  whatsappOptIn: z.boolean().default(false),
}).strict().refine((d) => d.maxValue === 0 || d.maxValue >= d.minValue, { message: "maxValue below minValue" });

export const takedownSchema = z.object({
  requesterName: z.string().trim().min(2).max(120),
  requesterEmail: z.string().trim().email().max(160),
  organization: z.string().trim().max(160).optional().default(""),
  tenderRef: z.string().trim().max(80).optional().default(""),
  tenderTitle: z.string().trim().min(3).max(300),
  tenderUrl: z.string().trim().max(500).optional().default("")
    .refine((v) => !v || /^https?:\/\//i.test(v), { message: "URL must start with http(s)://" }),
  reason: z.string().trim().min(3).max(80),
  details: z.string().trim().min(10).max(4000),
  evidenceUrl: z.string().trim().max(500).optional().default("")
    .refine((v) => !v || /^https?:\/\//i.test(v), { message: "URL must start with http(s)://" }),
  reference: z.string().trim().max(40).optional().default(""),
}).strict();
