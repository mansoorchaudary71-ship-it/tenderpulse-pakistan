/**
 * Public site URL — single source of truth.
 * Set NEXT_PUBLIC_SITE_URL in Hostinger env once the domain is attached
 * (e.g. https://tenderpulse.pk). Until then the GitHub Pages preview is
 * the public URL. Never hard-code a domain that is not owned yet.
 */
export const PREVIEW_SITE_URL =
  "https://mansoorchaudary71-ship-it.github.io/tenderpulse-pakistan";

function normalize(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export const siteUrl = normalize(
  process.env.NEXT_PUBLIC_SITE_URL || PREVIEW_SITE_URL
);

export const isSiteUrlConfigured = Boolean(
  process.env.NEXT_PUBLIC_SITE_URL?.trim()
);

/** Absolute auth callback URL Supabase must allow-list (see supabase/AUTH-SETUP.md). */
export function authCallbackUrl(origin?: string): string {
  if (isSiteUrlConfigured) return `${siteUrl}/auth/callback`;
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${origin || ""}${base}/auth/callback`;
}
