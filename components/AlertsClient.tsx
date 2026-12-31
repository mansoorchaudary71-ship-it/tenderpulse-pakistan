"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { apiPath, PROFILE_KEY } from "@/lib/match";

export default function AlertsClient() {
  const { demo, user, accessToken } = useAuth();
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState<any>(null);
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(PROFILE_KEY) || "null")); } catch { /* noop */ }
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
    };
    if (!/^\+?92[0-9]{10}$/.test(body.whatsapp)) { setMsg("WhatsApp format check karein (+923001234567)."); return; }
    // Always persist locally: dashboard AI-match scoring reads this profile.
    localStorage.setItem(PROFILE_KEY, JSON.stringify(body));
    setSaved(body);
    if (!demo && user) {
      const sb = getSupabase();
      const { error } = await sb!.from("alert_preferences").upsert({
        user_id: user.id, whatsapp: body.whatsapp, digest_time: body.digestTime,
        districts: body.districts, min_value: body.minValue, max_value: body.maxValue, pec_codes: body.pecCodes,
      });
      await sb!.from("profiles").update({ pec_category: body.pecCategory }).eq("id", user.id);
      setMsg(error ? "Local save ho gaya; Supabase: " + error.message : "Preferences Supabase mein save ho gayeen. AI match ab inhi par calculate hoga.");
      return;
    }
    // Demo/static preview: validate via API when a server exists, never block on it.
    const token = await accessToken().catch(() => null);
    const r = await fetch(apiPath("/api/alerts"), {
      method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }).catch(() => null);
    setMsg(r?.ok
      ? "Preferences save ho gayeen (DEMO browser + server validated). AI match ab inhi par calculate hoga."
      : "Preferences DEMO browser mein save ho gayeen. AI match ab inhi par calculate hoga; asal digest Supabase keys ke baad chalega.");
  }

  return (
    <form onSubmit={submit} className="card p-5 max-w-2xl space-y-3">
      <h2 className="font-bold text-lg">AI Agent &amp; Alert Preferences {demo && <span className="badge bg-amber-50 text-amber2">DEMO</span>}</h2>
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
      {msg && <p className="text-emerald2 font-semibold text-sm">{msg}</p>}
      <button className="btn">Save preferences</button>
    </form>
  );
}
