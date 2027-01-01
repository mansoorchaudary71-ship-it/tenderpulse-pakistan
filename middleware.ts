import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Protect /dashboard and /admin with real Supabase session (cookie-based).
 * Demo mode (keys absent or NEXT_PUBLIC_DEMO_MODE != "false") stays open
 * and is labelled DEMO in the UI. Static GitHub Pages preview ignores
 * middleware; AuthGate guards client-side there.
 */
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const demo = !url || !key || process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (req.nextUrl.pathname.startsWith("/api/")) res.headers.set("Cache-Control", "no-store");
  if (demo || req.nextUrl.pathname.startsWith("/api/")) return res;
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
    return NextResponse.redirect(login);
  }
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/api/:path*"] };
