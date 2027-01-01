"""Agent 3 — Civil Analyst (SRS §3/§14).

Parses tender text/clippings into strict JSON via Gemini free tier.
Newspaper/manual extraction is never auto-published: every extracted
tender and corrigendum goes to moderation_queue as pending_review with
source metadata, confidence and verification status. Only official portal
rows use the Portal Scout auto-publish path. No key/input -> clean skip.
"""
import hashlib
import json
import os
import sys
import urllib.request

from common import env, guard, log, supabase_upsert

SCHEMA = {
    "department": "string|null", "district": "string|null",
    "province": "string|null", "title": "string",
    "title_urdu": "string|null", "estimated_cost": "number|null",
    "cdr_percent": "number|null", "tender_fee": "number|null",
    "pec_category": "string|null", "pec_codes": "string[]",
    "closing_at": "ISO8601|null", "published_at": "ISO8601|null",
    "nit_number": "string|null", "category": "string|null",
    "newspaper_name": "string|null", "newspaper_edition": "string|null",
    "newspaper_page": "string|null", "confidence_score": "number 0-100",
    "is_corrigendum": "boolean", "parent_tender_id": "string|null",
}


def gemini_parse(text):
    prompt = ("Extract Pakistan construction tender fields as ONLY valid JSON "
              f"matching this schema {json.dumps(SCHEMA)}. Unknown = null, "
              f"never invent. Text:\n{text[:8000]}")
    req = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
        data=json.dumps({"contents": [{"parts": [{"text": prompt}]}],
                         "generationConfig": {"responseMimeType": "application/json"}}).encode(),
        headers={"Content-Type": "application/json",
                 "x-goog-api-key": env("GEMINI_API_KEY")}, method="POST")
    resp = json.loads(urllib.request.urlopen(req, timeout=60).read())
    return json.loads(resp["candidates"][0]["content"]["parts"][0]["text"])


def moderation_row(d, block):
    source = d.get("newspaper_name") or env("ANALYST_SOURCE") or "Civil Analyst extraction"
    external_id = "analyst-" + hashlib.sha256(block.encode()).hexdigest()[:24]
    confidence = d.get("confidence_score")
    try:
        confidence = max(0, min(100, float(confidence)))
    except (TypeError, ValueError):
        confidence = None
    return {
        "source": source, "external_id": external_id,
        "title": d.get("title") or "Corrigendum",
        "department": d.get("department"), "district": d.get("district"),
        "category": d.get("category"), "closing_at": d.get("closing_at"),
        "published_at": d.get("published_at"),
        "confidence_score": confidence,
        "verification_status": "pending_review", "status": "pending",
        "raw_metadata": {
            "extracted": d, "auto_published": False,
            "route": "moderation", "source_kind": "newspaper_or_manual",
        },
    }


def main():
    if not guard("civil_analyst"):
        return 0
    if not env("GEMINI_API_KEY"):
        log("civil_analyst", "skipped", "GEMINI_API_KEY missing — no fake parsing.")
        return 0
    path = env("ANALYST_INPUT_FILE")
    text = open(path, encoding="utf-8").read() if path and os.path.exists(path) else ""
    blocks = [b.strip() for b in text.split("---") if b.strip()]
    if not blocks:
        log("civil_analyst", "skipped",
            "No ANALYST_INPUT_FILE blocks (portal/epaper output). Nothing parsed.")
        return 0
    rows = []
    for block in blocks:
        try:
            d = gemini_parse(block)
        except Exception as e:
            log("civil_analyst", "error", f"Gemini parse failed: {e}")
            continue
        if d.get("title"):
            rows.append(moderation_row(d, block))
    if rows:
        n, err = supabase_upsert("moderation_queue", rows, "source,external_id")
        log("civil_analyst", "ok" if n else "skipped",
            f"queued {n} extracted tenders for moderation (not auto-published)"
            if n else f"not stored: {err}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
