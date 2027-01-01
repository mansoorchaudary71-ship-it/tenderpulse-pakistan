import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Nonce-based CSP (SRS §10) + session protection for /dashboard & /admin.
 * A fresh nonce per request replaces script-src 'unsafe-inline' on the
 * Node deploy; Next.js stamps its own scripts with the nonce from the
 * CSP header, and app/layout.tsx nonces the JSON-LD script via x-nonce.
 * Static GitHub Pages preview has no middleware — next.config headers
 * there keep the remaining protections (CSP needs the Node server).
 * Demo mode stays open; AuthGate guards the preview client-side.
 */
function csp(nonce: string): string {
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'", "base-uri 'self'", "form-action 'self'",
    "frame-ancestors 'none'", "object-src 'none'",
    "img-src 'self' data: blob: https://*.supabase.co",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://plausible.io",
    "upgrade-insecure-requests",
  ].join("; ");
}

export async function middleware(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp(nonce));
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (req.nextUrl.pathname.startsWith("/api/")) res.headers.set("Cache-Control", "no-store");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const demo = !url || !key || process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const guarded = req.nextUrl.pathname.startsWith("/dashboard") || req.nextUrl.pathname.startsWith("/admin");
  if (demo || !guarded) return res;

  const supabase = createServerClient(url!, key!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const login = new URL("/login", req.url);
    login.searchParams.set("next", req.nextUrl.pathname);
    const redirect = NextResponse.redirect(login);
    redirect.headers.set("Content-Security-Policy", csp(nonce));
    return redirect;
  }
  // Admin MFA enforcement (opt-in once staff enrol TOTP in Settings).
  if (req.nextUrl.pathname.startsWith("/admin") && process.env.REQUIRE_ADMIN_MFA === "true") {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      const settings = new URL("/dashboard/settings", req.url);
      settings.searchParams.set("mfa", "required");
      return NextResponse.redirect(settings);
    }
  }
  return res;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.svg|og-image.svg|manifest.webmanifest|.*\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)"],
};
