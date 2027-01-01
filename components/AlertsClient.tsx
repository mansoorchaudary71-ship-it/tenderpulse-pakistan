"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabase } from "@/lib/supabase/client";
import { apiPath, PROFILE_KEY } from "@/lib/match";
import { loadAlertPrefs, storeAlertPrefs, inQuietHours, type AlertPrefs } from "@/lib/alert-prefs";
import { buildDigestPreview, digestShareText, digestTenderLine, digestReminderState, loadDigestReminder, storeDigestReminder, markDigestDone, pktDate, type DigestPreview } from "@/lib/digest";
import { fmtPKR } from "@/lib/data";
import { syncDigestReminderAlert } from "@/lib/notifications";

export default function AlertsClient() {
  const { demo, user, accessToken } = useAuth();
  const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState<any>(null);
  const [prefs, setPrefs] = useState<AlertPrefs | null>(null);
  const [digest, setDigest] = useState<DigestPreview | null>(null);
  const [copyMsg, setCopyMsg] = useState("");
  const [reminder, setReminder] = useState<ReturnType<typeof digestReminderState> | null>(null);
  const refreshReminder = () => setReminder(digestReminderState());
  function digestDone() { markDigestDone(); refreshReminder(); }
  async function copyDigest() {
    if (!digest) return;
    try { await navigator.clipboard.writeText(digestShareText(digest)); digestDone(); setCopyMsg("Digest copied — paste it anywhere."); }
    catch { setCopyMsg("Copy blocked by the browser — use Download .txt instead."); }
  }
  function downloadDigest() {
    if (!digest) return;
    const url = URL.createObjectURL(new Blob([digestShareText(digest)], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "tenderpulse-daily-digest.txt"; a.click();
    URL.revokeObjectURL(url); digestDone();
  }
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(PROFILE_KEY) || "null")); } catch { /* noop */ }
    setPrefs(loadAlertPrefs());
    setDigest(buildDigestPreview()); refreshReminder();
    /* Due reminder also lands as one deduped in-app notification. */
    syncDigestReminderAlert({ demo, userId: user?.id }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, user?.id]);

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
      emailOptIn: f.get("emailOptIn") === "on",
      whatsappOptIn: f.get("whatsappOptIn") === "on",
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
    storeAlertPrefs(nextPrefs); setPrefs(nextPrefs); setDigest(buildDigestPreview());
    if (!demo && user) {
      const sb = getSupabase();
      const { error } = await sb!.from("alert_preferences").upsert({
        user_id: user.id, whatsapp: body.whatsapp, digest_time: body.digestTime,
        districts: body.districts, min_value: body.minValue, max_value: body.maxValue, pec_codes: body.pecCodes,
        quiet_enabled: body.quietEnabled, quiet_start: body.quietStart, quiet_end: body.quietEnd,
        frequency: body.frequency, timezone: "Asia/Karachi",
        email_opt_in: body.emailOptIn, whatsapp_opt_in: body.whatsappOptIn,
        email_opted_at: body.emailOptIn ? new Date().toISOString() : null,
        whatsapp_opted_at: body.whatsappOptIn ? new Date().toISOString() : null,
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
    <div className="max-w-2xl space-y-4">
    <form onSubmit={submit} className="card p-5 space-y-3">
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
      <fieldset className="rounded-xl border border-line p-4 space-y-2">
        <legend className="px-1 text-sm font-bold">Delivery consent</legend>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="emailOptIn" className="!w-auto" defaultChecked={!!saved?.emailOptIn} />
          Send my tender digest by email when Resend is connected
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="whatsappOptIn" className="!w-auto" defaultChecked={!!saved?.whatsappOptIn} />
          Send high-match and deadline alerts to my WhatsApp when WhatsApp Business is connected
        </label>
        <p className="text-xs text-muted">Both channels stay off unless you tick them. Saving a number alone is not consent.</p>
      </fieldset>
      <div><label>PEC codes</label><input name="pecCodes" placeholder="CE01, CE02, EE04" defaultValue={(saved?.pecCodes || []).join(", ")} /></div>
      <fieldset key={prefs ? "prefs-loaded" : "prefs-loading"} className="rounded-xl border border-line p-4 space-y-3">
        <legend className="px-1 text-sm font-bold">Quiet hours &amp; frequency</legend>
        <p className="text-xs text-muted">
          Non-urgent in-app alerts are held during quiet hours and batched by frequency —
          held alerts are generated later, never lost. A tender closing within 48 hours
          always comes through. Email/WhatsApp delivery joins once Resend/WhatsApp connect and only for channels you opted into.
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
    {digest && (
      <section className="card p-5" aria-label="Daily digest preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-lg">Daily digest preview</h2>
          <span className="flex flex-wrap gap-1.5">
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setDigest(buildDigestPreview())}>Refresh preview</button>
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={copyDigest}>Copy digest</button>
            <a className="btn-ghost !py-1.5 text-xs" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(digestShareText(digest))}`} onClick={digestDone}>Share on WhatsApp</a>
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={downloadDigest}>Download .txt</button>
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">{digest.generatedFor}</p>
        {reminder && (
          <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm ${reminder.due ? "border-amber-200 bg-amber-50" : "border-line bg-slate-50"}`} role={reminder.due ? "alert" : undefined} aria-label="Digest copy reminder">
            <b>{reminder.due ? "Digest copy reminder — due" : "Digest copy reminder"}</b>
            <span className="min-w-0 flex-1 text-muted">{reminder.label}. In-app reminder only until email/WhatsApp delivery connects — the site sends nothing.</span>
            {reminder.due && <button type="button" className="btn !py-1 text-xs" onClick={copyDigest}>Copy today&apos;s digest</button>}
            {reminder.enabled && !reminder.doneToday && !reminder.snoozed && (
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => { storeDigestReminder({ ...loadDigestReminder(), snoozedPktDate: pktDate() }); refreshReminder(); }}>Snooze today</button>)}
            <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => { storeDigestReminder({ ...loadDigestReminder(), enabled: !reminder.enabled }); refreshReminder(); }}>
              {reminder.enabled ? "Turn reminder off" : "Turn reminder on"}</button>
          </div>)}
        <div className="mt-3 rounded-card border border-line bg-slate-50 p-4 text-sm space-y-3">
          <p><span className="text-muted">Subject:</span> <b>{digest.subject}</b></p>
          <p><span className="mono font-bold">{digest.totalOpen}</span> open tenders · <span className="mono font-bold">{fmtPKR(digest.totalValue)}</span> estimated value in the current set.</p>
          <DigestList title={`Closing within 7 days (${digest.closingSoon.length})`} lines={digest.closingSoon.map(digestTenderLine)} empty="Nothing closes within 7 days in the current set." />
          <DigestList title="Top AI matches for your profile" lines={digest.topMatches.map(digestTenderLine)} empty="No open tenders to match yet." />
          <DigestList title={`Tracked organizations (${digest.trackedAlerts.length})`} lines={digest.trackedAlerts.map((a) => `${a.title} — ${a.body}`)} empty="Follow a department in Organization Tracking to see its tenders here." />
          <DigestList title={`Saved-search alerts (${digest.savedAlerts.length})`} lines={digest.savedAlerts.map((a) => `${a.title} — ${a.body}`)} empty="No new saved-search matches since the last baseline." />
          <DigestList title={`Corrigendums (${digest.corrigendums.length})`} lines={digest.corrigendums.map((t) => `${t.title} — ${t.corrigendums[t.corrigendums.length - 1].note}`)} empty="No corrigendums in the current set." />
        </div>
        {copyMsg && <p className="mt-2 text-xs font-semibold text-emerald2" role="status">{copyMsg}</p>}
        <p className="mt-2 text-xs text-muted">{digest.deliveryNote} Copy/share is done by you — the site sends nothing.</p>
      </section>
    )}
    </div>
  );
}

function DigestList({ title, lines, empty }: { title: string; lines: string[]; empty: string }) {
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      {lines.length
        ? <ul className="mt-1 list-disc space-y-1 pl-5">{lines.slice(0, 8).map((l, i) => <li key={i}>{l}</li>)}</ul>
        : <p className="mt-1 text-muted">{empty}</p>}
    </div>
  );
}
