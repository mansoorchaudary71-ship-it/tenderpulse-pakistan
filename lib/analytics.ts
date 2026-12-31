"use client";
/** Analytics hooks: fires to GA4/Plausible only if owner sets env IDs.
 *  No ID = no network call (demo-safe). Events: page_view, signup,
 *  trial_start, payment_submit, support_ticket, onboarding_complete. */
export function track(event: string, props: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as any;
  if (process.env.NEXT_PUBLIC_GA_ID && typeof w.gtag === "function") w.gtag("event", event, props);
  if (process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN && typeof w.plausible === "function") w.plausible(event, { props });
}
