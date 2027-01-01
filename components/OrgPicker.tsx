"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { loadOrganization, loadActiveOrganizationId, storeActiveOrganizationId } from "@/lib/organizations";

export type OrgOption = { id: string; name: string };

/** Shared-workspace picker (SRS §5): Personal vs organization scope.
 *  Live options come from organizations the user owns or belongs to;
 *  preview uses the browser organization. Selection persists. */
export default function OrgPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { user, demo } = useAuth();
  const [options, setOptions] = useState<OrgOption[]>([{ id: "personal", name: "Personal workspace" }]);
  useEffect(() => {
    const local = loadOrganization(user?.email || "");
    setOptions([{ id: "personal", name: "Personal workspace" }, { id: local.id, name: local.name }]);
    if (demo || !user) return;
    const sb = getSupabase(); if (!sb) return;
    (async () => {
      const [{ data: owned }, { data: member }] = await Promise.all([
        sb.from("organizations").select("id,name").eq("owner_id", user.id),
        sb.from("organization_members").select("organization_id,organizations(id,name)").eq("user_id", user.id),
      ]);
      const map = new Map<string, string>();
      (owned || []).forEach((o: any) => map.set(o.id, o.name));
      (member || []).forEach((m: any) => { if (m.organizations) map.set(m.organizations.id, m.organizations.name); });
      if (map.size) setOptions([{ id: "personal", name: "Personal workspace" },
        ...Array.from(map, ([id, name]) => ({ id, name }))]);
    })();
  }, [user, demo]);
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <label className="font-semibold" htmlFor="tp-org-picker">Workspace</label>
      <select id="tp-org-picker" className="!w-auto !py-1.5 text-sm" value={value}
        onChange={(e) => { storeActiveOrganizationId(e.target.value); onChange(e.target.value); }}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      <Link className="text-xs font-semibold text-[#087F65] underline" href="/dashboard/team">Manage team</Link>
    </span>
  );
}
export { loadActiveOrganizationId };
