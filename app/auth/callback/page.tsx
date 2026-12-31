"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase, isDemoMode } from "@/lib/supabase/client";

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
      await fetch("/api/trial", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      router.replace("/dashboard");
    })();
  }, [router]);
  return <main className="max-w-md mx-auto px-4 py-20 text-center"><div className="card p-6"><h1 className="text-xl font-extrabold">TenderPulse Pakistan</h1><p className="text-sm text-muted mt-2">{msg}</p></div></main>;
}
