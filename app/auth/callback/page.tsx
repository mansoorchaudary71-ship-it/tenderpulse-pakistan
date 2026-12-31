"use client";
import { useEffect, useState } from "react";
import { apiPath } from "@/lib/match";
import { useRouter } from "next/navigation";
import { getSupabase, isDemoMode } from "@/lib/supabase/client";
import { LanguageToggle } from "@/lib/i18n";

export default function Page() {
  const router = useRouter();
  const [msg, setMsg] = useState("Email confirm ho raha hai…");
  useEffect(() => {
    (async () => {
      if (isDemoMode) { router.replace("/dashboard"); return; }
      const sb = getSupabase(); if (!sb) { setMsg("Supabase keys not configured."); return; }
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) await sb.auth.exchangeCodeForSession(code);
      const { data } = await sb.auth.getSession();
      if (!data.session) { setMsg("Confirmation link expire ho gaya hai — dobara signup/login karein."); return; }
      await fetch(apiPath("/api/trial"), { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      router.replace("/dashboard");
    })();
  }, [router]);
  return <main className="max-w-md mx-auto px-4 py-20 text-center"><div className="card p-6"><div className="flex justify-end mb-3"><LanguageToggle /></div><h1 className="text-xl font-bold">TenderPulse Pakistan</h1><p className="text-sm text-muted mt-2">{msg}</p></div></main>;
}
