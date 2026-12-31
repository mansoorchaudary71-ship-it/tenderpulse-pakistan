"use client";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";

export default function AuthStatus({ dark = false }: { dark?: boolean }) {
  const { user, demo, subscription, signOut, loading } = useAuth();
  if (loading) return null;
  if (!user) return (
    <span className="flex gap-2 items-center">
      <Link className="btn-ghost" href="/login">Login</Link>
      <Link className="btn" href="/signup">7-Day Free Trial</Link>
    </span>
  );
  return (
    <span className={`flex gap-2 items-center text-sm ${dark ? "text-slate-200" : ""}`}>
      <span className="hidden sm:inline">
        {user.email} {demo && <span className="badge bg-amber-50 text-amber2">DEMO</span>}
        {subscription && <span className="badge bg-emerald-50 text-emerald2 ml-1">{subscription.plan} · {subscription.status}</span>}
      </span>
      <button className="btn-ghost !py-1" onClick={signOut}>Logout</button>
    </span>
  );
}
