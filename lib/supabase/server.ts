import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const serverConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
export const demoMode = !serverConfigured || process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

/** Service-role client (server only). Returns null until owner sets keys. */
export function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Verify a Bearer access token from the browser client. */
export async function userFromRequest(req: Request) {
  const svc = serviceClient();
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!svc || !token) return { svc, user: null };
  const { data, error } = await svc.auth.getUser(token);
  return { svc, user: error ? null : data.user };
}
