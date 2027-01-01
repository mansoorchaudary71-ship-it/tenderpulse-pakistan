"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { apiPath, PROFILE_KEY } from "@/lib/match";
import { loadAlertPrefs, storeAlertPrefs, inQuietHours, type AlertPrefs } from "@/lib/alert-prefs";

export default function AlertsClient() {
  const { demo, user, accessToken } = useAuth();
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState<any>(null);
  const [prefs, setPrefs] = useState<AlertPrefs | null>(null);
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(PROFILE_KEY) || "null")); } catch { /* noop */ }
    setPrefs(loadAlertPrefs());
  }, []);

  async function submit(e: any) {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = {
      whatsapp: String(f.get("whatsapp") || ""),
      digestTime: String(f.get("digestTime") || "12:00"),
      districts: String(f.get("districts") || "").split(",").map((s) => s.trim()).filter(Boolean),
      minValue: +String(f.get("minValue") || 0),
      maxValue: +String(f.get("maxValue") || 0),
      pecCodes: String(f.get("pecCodes") || "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean),
      pecCategory: String(f.get("pecCategory") || "C-5"),
      quietEnabled: f.get("quietEnabled") === "on",
      quietStart: String(f.get("quietStart") || "22:00"),
      quietEnd: String(f.get("quietEnd") || "07:00"),
      frequency: (["instant", "daily", "weekly"].includes(String(f.get("frequency")))
        ? String(f.get("frequency")) : "instant") as AlertPrefs["frequency"],
    };
    if (!/^\+?92[0-9]{10}$/.test(body.whatsapp)) { setMsg("Check the WhatsApp format (+923001234567)."); return; }
    // Always persist locally: dashboard AI-match scoring reads this profile.
    localStorage.setItem(PROFILE_KEY, JSON.stringify(body));
    setSaved(body);
    const nextPrefs: AlertPrefs = {
      quietEnabled: body.quietEnabled, quietStart: body.quietStart, quietEnd: body.quietEnd,
      frequency: body.frequency, digestTime: body.digestTime, timezone: "Asia/Karachi",
    };
    storeAlertPrefs(nextPrefs); setPrefs(nextPrefs);
    if (!demo && user) {
      const sb = getSupabase();
      const { error } = await sb!.from("alert_preferences").upsert({
        user_id: user.id, whatsapp: body.whatsapp, digest_time: body.digestTime,
        districts: body.districts, min_value: body.minValue, max_value: body.maxValue, pec_codes: body.pecCodes,
        quiet_enabled: body.quietEnabled, quiet_start: body.quietStart, quiet_end: body.quietEnd,
        frequency: body.frequency, timezone: "Asia/Karachi",
      });
      await sb!.from("profiles").update({ pec_category: body.pecCategory }).eq("id", user.id);
      setMsg(error ? "Saved locally; Supabase: " + error.message : "Preferences saved to Supabase. AI match will now be calculated from these.");
      return;
    }
    // Demo/static preview: validate via API when a server exists, never block on it.
    const token = await accessToken().catch(() => null);
    const r = await fetch(apiPath("/api/alerts"), {
      method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }).catch(() => null);
    setMsg(r?.ok
      ? "Preferences saved (browser + server validated). AI match will now be calculated from these."
      : "Preferences saved in this browser. AI match will now be calculated from these; the live digest will run once Supabase keys are connected.");
  }

  return (
    <form onSubmit={submit} className="card p-5 max-w-2xl space-y-3">
      <h2 className="font-bold text-lg">AI Agent &amp; Alert Preferences</h2>
      <div><label>WhatsApp number</label><input name="whatsapp" placeholder="+923001234567" required defaultValue={saved?.whatsapp || ""} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label>Daily digest time (PKT)</label><input name="digestTime" type="time" defaultValue={saved?.digestTime || "12:00"} /></div>
        <div><label>My PEC category</label>
          <select name="pecCategory" defaultValue={saved?.pecCategory || "C-5"}>
            {["C-A", "C-B", "C-1", "C-2", "C-3", "C-4", "C-5", "C-6"].map((c) => <option key={c}>{c}</option>)}
          </select></div>
      </div>
      <div><label>Preferred districts (comma separated)</label><input name="districts" placeholder="Okara, Lahore, Karachi" defaultValue={(saved?.districts || []).join(", ")} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label>Min project PKR</label><input name="minValue" type="number" min={0} defaultValue={saved?.minValue ?? 0} /></div>
        <div><label>Max project PKR</label><input name="maxValue" type="number" min={0} defaultValue={saved?.maxValue ?? 100000000} /></div>
      </div>
      <div><label>PEC codes</label><input name="pecCodes" placeholder="CE01, CE02, EE04" defaultValue={(saved?.pecCodes || []).join(", ")} /></div>
      <fieldset key={prefs ? "prefs-loaded" : "prefs-loading"} className="rounded-xl border border-line p-4 space-y-3">
        <legend className="px-1 text-sm font-bold">Quiet hours &amp; frequency</legend>
        <p className="text-xs text-muted">
          Non-urgent in-app alerts are held during quiet hours and batched by frequency —
          held alerts are generated later, never lost. A tender closing within 48 hours
          always comes through. Email/WhatsApp delivery joins once Resend/WhatsApp connect.
          {prefs?.quietEnabled && inQuietHours(prefs) && <b className="text-amber-700"> Quiet hours are active right now (PKT).</b>}
        </p>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="quietEnabled" className="!w-auto" defaultChecked={prefs?.quietEnabled} />
          Enable quiet hours (Asia/Karachi)
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div><label>Quiet from</label><input name="quietStart" type="time" defaultValue={prefs?.quietStart || "22:00"} /></div>
          <div><label>Quiet until</label><input name="quietEnd" type="time" defaultValue={prefs?.quietEnd || "07:00"} /></div>
        </div>
        <div><label>Alert frequency</label>
          <select name="frequency" defaultValue={prefs?.frequency || "instant"}>
            <option value="instant">Instant — as matches are found</option>
            <option value="daily">Daily batch</option>
            <option value="weekly">Weekly batch</option>
          </select></div>
      </fieldset>
      {msg && <p className="text-emerald2 font-semibold text-sm">{msg}</p>}
      <button className="btn">Save preferences</button>
    </form>
  );
}
