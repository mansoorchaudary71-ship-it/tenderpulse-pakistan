"""Agent 4 — Client Concierge: match tenders to alert_preferences, send
Resend HTML digest, print WhatsApp wa.me payloads for high matches and
24h deadline reminders. No keys/data -> clean skip, no fake sends."""
import json, sys, urllib.parse, urllib.request
from datetime import datetime, timezone, timedelta
from common import env, guard, log, supabase_select

def score(t, p):
    s = 0
    codes = [c.upper() for c in (p.get("pec_codes") or [])]
    if codes and set(codes) & set(x.upper() for x in (t.get("pec_codes") or [])):
        s += 40
    if p.get("districts") and t.get("district") in p["districts"]:
        s += 30
    cost = float(t.get("estimated_cost") or 0)
    if cost and float(p.get("min_value") or 0) <= cost <= float(p.get("max_value") or 1e18):
        s += 30
    return s

def main():
    if not guard("client_concierge"):
        return 0
    tenders, err = supabase_select("tenders", "select=*&is_sample=eq.false&order=closing_at.asc&limit=200")
    if tenders is None:
        log("client_concierge", "skipped", f"Supabase not configured: {err}. No fake sends.")
        return 0
    prefs, err = supabase_select("alert_preferences", "select=*")
    if not prefs:
        log("client_concierge", "skipped", "No alert_preferences subscribers yet.")
        return 0
    now = datetime.now(timezone.utc)
    for p in prefs:
        matched = [(score(t, p), t) for t in tenders]
        matched = sorted([m for m in matched if m[0] >= 40], key=lambda x: -x[0])[:10]
        urgent = [t for _, t in matched if t.get("closing_at") and
                  now < datetime.fromisoformat(t["closing_at"].replace("Z", "+00:00")) <= now + timedelta(hours=24)]
        for t in urgent:
            text = f"Deadline 24h: {t.get('title')} closing {t.get('closing_at')}"
            print("WhatsApp payload:", f"https://wa.me/{(p.get('whatsapp') or '').lstrip('+')}?text=" + urllib.parse.quote(text))
        if not env("RESEND_API_KEY") or not env("DIGEST_FROM_EMAIL"):
            log("client_concierge", "skipped", "RESEND_API_KEY/DIGEST_FROM_EMAIL missing — email digest not sent (WhatsApp payloads above only).")
            continue
        profiles, _ = supabase_select("profiles", f"select=email&id=eq.{p['user_id']}")
        email = (profiles or [{}])[0].get("email")
        if not email or not matched:
            continue
        items = "".join(f"<li><b>{s}% match</b> {t.get('title')} — {t.get('district')} — closing {t.get('closing_at')}</li>" for s, t in matched)
        req = urllib.request.Request("https://api.resend.com/emails",
            data=json.dumps({"from": env("DIGEST_FROM_EMAIL"), "to": [email],
                             "subject": "TenderPulse Daily Digest",
                             "html": f"<h2>Today's matched tenders</h2><ul>{items}</ul>"}).encode(),
            headers={"Authorization": f"Bearer {env('RESEND_API_KEY')}", "Content-Type": "application/json"},
            method="POST")
        try:
            urllib.request.urlopen(req, timeout=30).read()
            log("client_concierge", "ok", f"digest sent to subscriber ({len(matched)} matches)")
        except Exception as e:
            log("client_concierge", "error", f"Resend failed: {e}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
