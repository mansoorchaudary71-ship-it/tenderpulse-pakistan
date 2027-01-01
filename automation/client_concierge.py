"""Agent 4 — Client Concierge (SRS §8).

Matches live tenders to alert_preferences and delivers only through
channels the user explicitly opted into:
- Email digest through Resend when RESEND_API_KEY + DIGEST_FROM_EMAIL exist.
- WhatsApp Cloud API template messages when WHATSAPP_ACCESS_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_TEMPLATE_NAME exist.

Quiet hours (Asia/Karachi), instant/daily/weekly frequency and digest
time are honoured; tenders closing within 48 hours bypass quiet hours.
delivery_events dedupe keys make retries idempotent. Missing keys or
opt-in means a clean skip — no fake sends and no personal numbers printed.
"""
import hashlib
import html
import json
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from common import env, guard, log, supabase_insert, supabase_select, supabase_update

PKT = ZoneInfo("Asia/Karachi")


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


def parse_dt(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def minutes(value, fallback):
    try:
        h, m = str(value or fallback).split(":")[:2]
        return int(h) * 60 + int(m)
    except (ValueError, TypeError):
        h, m = fallback.split(":")
        return int(h) * 60 + int(m)


def in_quiet_hours(p, now):
    if not p.get("quiet_enabled"):
        return False
    start, end = minutes(p.get("quiet_start"), "22:00"), minutes(p.get("quiet_end"), "07:00")
    if start == end:
        return False
    local = now.astimezone(PKT)
    cur = local.hour * 60 + local.minute
    return start <= cur < end if start < end else cur >= start or cur < end


def digest_due(p, now):
    frequency = p.get("frequency") or "instant"
    if frequency == "instant":
        return True
    local = now.astimezone(PKT)
    if local.hour * 60 + local.minute < minutes(p.get("digest_time"), "12:00"):
        return False
    last = parse_dt(p.get("last_digest_sent_at"))
    if not last:
        return True
    return now - last >= timedelta(days=1 if frequency == "daily" else 7)


def claim_delivery(user_id, channel, dedupe_key):
    row, err = supabase_insert("delivery_events", {
        "user_id": user_id, "channel": channel,
        "dedupe_key": dedupe_key, "status": "pending",
    })
    return (None, "duplicate") if err == "duplicate" else (row, err)


def finish_delivery(dedupe_key, status, provider_id=None, error=None):
    supabase_update("delivery_events", f"dedupe_key=eq.{dedupe_key}", {
        "status": status, "provider_id": provider_id,
        "error": (error or "")[:500] or None,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    })


def tender_line(t, s):
    closing = str(t.get("closing_at") or "closing date not stated")[:16].replace("T", " ")
    return (f"{s}% match — {t.get('title') or 'Tender'} — {t.get('department') or ''} "
            f"— {t.get('district') or ''} — closing {closing}")


def send_email(email, matched, dedupe_key):
    if not env("RESEND_API_KEY") or not env("DIGEST_FROM_EMAIL"):
        return None, "RESEND_API_KEY/DIGEST_FROM_EMAIL missing"
    lines = [tender_line(t, s) for s, t in matched]
    payload = {
        "from": env("DIGEST_FROM_EMAIL"), "to": [email],
        "subject": "TenderPulse Pakistan — matched tenders",
        "html": "<h2>Today's matched tenders</h2><ul>" +
                "".join(f"<li>{html.escape(line)}</li>" for line in lines) +
                "</ul><p>Verify every detail from the original official notice before bidding.</p>",
        "text": "Today's matched tenders\n\n" + "\n".join(lines) +
                "\n\nVerify every detail from the original official notice before bidding.",
    }
    req = urllib.request.Request(
        "https://api.resend.com/emails", data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {env('RESEND_API_KEY')}",
                 "Content-Type": "application/json",
                 "Idempotency-Key": dedupe_key}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read() or b"{}").get("id"), None


def send_whatsapp(number, matched):
    token, phone_id, template = (env("WHATSAPP_ACCESS_TOKEN"),
                                  env("WHATSAPP_PHONE_NUMBER_ID"),
                                  env("WHATSAPP_TEMPLATE_NAME"))
    if not token or not phone_id or not template:
        return None, "WhatsApp Business env missing"
    digits = "".join(ch for ch in str(number or "") if ch.isdigit())
    if not digits.startswith("92") or len(digits) != 12:
        return None, "invalid Pakistan WhatsApp number"
    top_score, top = matched[0]
    closing = str(top.get("closing_at") or "")[:16].replace("T", " ")
    summary = (f"{len(matched)} matched tender(s). Top: {top.get('title') or 'Tender'} "
               f"({top_score}% match), closing {closing}.")
    payload = {
        "messaging_product": "whatsapp", "to": digits, "type": "template",
        "template": {"name": template,
                     "language": {"code": env("WHATSAPP_TEMPLATE_LANGUAGE") or "en"},
                     "components": [{"type": "body", "parameters": [
                         {"type": "text", "text": summary[:900]}]}]},
    }
    req = urllib.request.Request(
        f"https://graph.facebook.com/v21.0/{phone_id}/messages",
        data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST")
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read() or b"{}")
    messages = data.get("messages") or []
    return (messages[0].get("id") if messages else None), None


def deliver(user_id, channel, key, sender, on_sent):
    _, claim_err = claim_delivery(user_id, channel, key)
    if claim_err == "duplicate":
        return "duplicate"
    if claim_err:
        log("client_concierge", "error", f"delivery claim failed: {claim_err}")
        return "error"
    try:
        provider_id, send_err = sender()
    except Exception as e:
        provider_id, send_err = None, str(e)
    if send_err:
        finish_delivery(key, "skipped" if "missing" in send_err else "failed", error=send_err)
        log("client_concierge", "skipped", f"{channel} not sent: {send_err}")
        return "skipped"
    finish_delivery(key, "sent", provider_id=provider_id)
    on_sent()
    return "sent"


def main():
    if not guard("client_concierge"):
        return 0
    tenders, err = supabase_select(
        "tenders", "select=*&is_sample=eq.false&order=closing_at.asc&limit=200")
    if tenders is None:
        log("client_concierge", "skipped", f"Supabase not configured: {err}. No fake sends.")
        return 0
    prefs, _ = supabase_select("alert_preferences", "select=*")
    if not prefs:
        log("client_concierge", "skipped", "No alert_preferences subscribers yet.")
        return 0

    now = datetime.now(timezone.utc)
    sent = skipped = 0
    for p in prefs:
        matched = sorted([(score(t, p), t) for t in tenders if score(t, p) >= 40],
                         key=lambda x: -x[0])[:10]
        if not matched:
            continue
        urgent = any((dt := parse_dt(t.get("closing_at"))) and
                     now < dt <= now + timedelta(hours=48) for _, t in matched)
        if in_quiet_hours(p, now) and not urgent:
            skipped += 1
            continue
        fingerprint = hashlib.sha256(
            ",".join(str(t.get("id")) for _, t in matched).encode()).hexdigest()[:20]
        day = now.astimezone(PKT).date().isoformat()

        if p.get("email_opt_in") and digest_due(p, now):
            profiles, _ = supabase_select("profiles", f"select=email&id=eq.{p['user_id']}")
            email = (profiles or [{}])[0].get("email")
            if email:
                result = deliver(
                    p["user_id"], "email", f"email:{p['user_id']}:{day}:{fingerprint}",
                    lambda: send_email(email, matched, f"email:{p['user_id']}:{day}:{fingerprint}"),
                    lambda: supabase_update(
                        "alert_preferences", f"user_id=eq.{p['user_id']}",
                        {"last_digest_sent_at": now.isoformat(),
                         "last_alert_batch_at": now.isoformat()}))
                sent += result == "sent"
                skipped += result in ("duplicate", "skipped")

        if p.get("whatsapp_opt_in") and (urgent or matched[0][0] >= 80):
            result = deliver(
                p["user_id"], "whatsapp", f"whatsapp:{p['user_id']}:{day}:{fingerprint}",
                lambda: send_whatsapp(p.get("whatsapp"), matched),
                lambda: supabase_update(
                    "alert_preferences", f"user_id=eq.{p['user_id']}",
                    {"last_whatsapp_sent_at": now.isoformat()}))
            sent += result == "sent"
            skipped += result in ("duplicate", "skipped")

    log("client_concierge", "ok", f"delivery run complete: {sent} sent, {skipped} held/duplicate")
    return 0


if __name__ == "__main__":
    sys.exit(main())
