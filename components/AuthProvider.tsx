"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiPath } from "@/lib/match";
import { getSupabase, isDemoMode } from "@/lib/supabase/client";
import { authCallbackUrl } from "@/lib/site-url";

export type AuthUser = { id: string; email: string; demo?: boolean };
type Ctx = {
  user: AuthUser | null; loading: boolean; demo: boolean;
  subscription: { plan: string; status: string; trial_ends_at?: string | null; current_period_end?: string | null } | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInWithGoogle: (next?: string) => Promise<string | null>;
  signUp: (email: string, password: string, company: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  accessToken: () => Promise<string | null>;
  refreshSubscription: () => Promise<void>;
};
const AuthCtx = createContext<Ctx | null>(null);
export const useAuth = () => {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
};
const DEMO_USER_KEY = "tp-demo-user";
const DEMO_SUB_KEY = "tp-demo-subscription";

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subscription, setSubscription] = useState<Ctx["subscription"]>(null);
  const [loading, setLoading] = useState(true);

  const refreshSubscription = useCallback(async () => {
    if (isDemoMode) {
      try { setSubscription(JSON.parse(localStorage.getItem(DEMO_SUB_KEY) || "null")); } catch { setSubscription(null); }
      return;
    }
    const sb = getSupabase(); if (!sb) return;
    const { data } = await sb.from("subscriptions").select("plan,status,trial_ends_at,current_period_end")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    setSubscription(data || null);
  }, []);

  useEffect(() => {
    if (isDemoMode) {
      try { setUser(JSON.parse(localStorage.getItem(DEMO_USER_KEY) || "null")); } catch { setUser(null); }
      refreshSubscription(); setLoading(false); return;
    }
    const sb = getSupabase(); if (!sb) { setLoading(false); return; }
    sb.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setUser(u ? { id: u.id, email: u.email || "" } : null);
      setLoading(false); if (u) refreshSubscription();
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, email: u.email || "" } : null);
      if (u) refreshSubscription(); else setSubscription(null);
    });
    return () => sub.subscription.unsubscribe();
  }, [refreshSubscription]);

  const demoSignIn = (email: string) => {
    const u = { id: "demo-" + email.toLowerCase(), email, demo: true };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(u)); setUser(u);
    return null;
  };
  const signIn: Ctx["signIn"] = async (email, password) => {
    if (isDemoMode) return demoSignIn(email);
    const sb = getSupabase(); if (!sb) return "Supabase keys not configured.";
    const { error } = await sb.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  };
  const signUp: Ctx["signUp"] = async (email, password, company) => {
    if (isDemoMode) {
      demoSignIn(email);
      const trial = { plan: "pro", status: "trialing", trial_ends_at: new Date(Date.now() + 7 * 864e5).toISOString() };
      localStorage.setItem(DEMO_SUB_KEY, JSON.stringify(trial)); setSubscription(trial);
      return null;
    }
    const sb = getSupabase(); if (!sb) return "Supabase keys not configured.";
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { company }, emailRedirectTo: authCallbackUrl(window.location.origin) },
    });
    if (error) return error.message;
    if (!data.session) return "CONFIRM_EMAIL";
    await fetch(apiPath("/api/trial"), { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
    await refreshSubscription();
    return null;
  };
  const signInWithGoogle: Ctx["signInWithGoogle"] = async (next = "/dashboard") => {
    if (isDemoMode) return "Google sign-in activates once Supabase keys are connected and the Google provider is enabled (see supabase/AUTH-SETUP.md). Email login works in this preview.";
    const sb = getSupabase(); if (!sb) return "Supabase keys not configured.";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${authCallbackUrl(window.location.origin)}?next=${encodeURIComponent(safeNext)}` },
    });
    return error ? error.message : null;
  };
  const signOut = async () => {
    if (isDemoMode) { localStorage.removeItem(DEMO_USER_KEY); setUser(null); return; }
    await getSupabase()?.auth.signOut(); setUser(null); setSubscription(null);
  };
  const accessToken = async () => {
    if (isDemoMode) return null;
    const { data } = (await getSupabase()?.auth.getSession()) || { data: { session: null } };
    return data.session?.access_token || null;
  };
  return <AuthCtx.Provider value={{ user, loading, demo: isDemoMode, subscription, signIn, signInWithGoogle, signUp, signOut, accessToken, refreshSubscription }}>{children}</AuthCtx.Provider>;
}
