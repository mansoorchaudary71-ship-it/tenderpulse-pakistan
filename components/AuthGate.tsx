"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

/** Client-side guard (static preview + Hostinger). Demo mode stays open but labelled. */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, demo } = useAuth();
  const router = useRouter(); const path = usePathname();
  useEffect(() => {
    if (!loading && !demo && !user) router.replace(`/login?next=${encodeURIComponent(path || "/dashboard")}`);
  }, [loading, demo, user, router, path]);
  if (loading) return <p className="p-6 text-sm text-muted">Session check ho raha hai…</p>;
  if (!demo && !user) return <p className="p-6 text-sm text-muted">Login par redirect ho raha hai…</p>;
  return <>{children}</>;
}
