"""Agent 3 — Civil Analyst: parse tender text/clippings into strict JSON via
Gemini free tier, validate fields, upsert tenders + link corrigendums.
Input: ANALYST_INPUT_FILE (text, one tender per --- block) or stdin blocks.
No GEMINI_API_KEY / no input -> clean skip, no fake parsing."""
import json, os, sys, urllib.request
from common import env, guard, log, supabase_upsert

SCHEMA = {"department": "string|null", "district": "string|null", "province": "string|null",
          "title": "string", "title_urdu": "string|null", "estimated_cost": "number|null",
          "cdr_percent": "number|null", "tender_fee": "number|null", "pec_category": "string|null",
          "pec_codes": "string[]", "closing_at": "ISO8601|null", "is_corrigendum": "boolean",
          "parent_tender_id": "string|null"}

def gemini_parse(text):
    key = env("GEMINI_API_KEY")
    prompt = ("Extract Pakistan construction tender fields as ONLY valid JSON matching this schema "
              f"{json.dumps(SCHEMA)}. Unknown = null, never invent. Text:\n{text[:8000]}")
    req = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
        data=json.dumps({"contents": [{"parts": [{"text": prompt}]}],
                         "generationConfig": {"responseMimeType": "application/json"}}).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key}, method="POST")
    resp = json.loads(urllib.request.urlopen(req, timeout=60).read())
    return json.loads(resp["candidates"][0]["content"]["parts"][0]["text"])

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
        log("civil_analyst", "skipped", "No ANALYST_INPUT_FILE blocks (portal/epaper output). Nothing parsed.")
        return 0
    tenders, corrigendums = [], []
    for block in blocks:
        try:
            d = gemini_parse(block)
        except Exception as e:
            log("civil_analyst", "error", f"Gemini parse failed: {e}")
            continue
        if d.get("is_corrigendum") and d.get("parent_tender_id"):
            corrigendums.append({"tender_id": d["parent_tender_id"],
                                 "note": d.get("title") or "Corrigendum",
                                 "new_closing_at": d.get("closing_at")})
        elif d.get("title"):
            tenders.append({k: d.get(k) for k in
                            ("department", "district", "province", "title", "title_urdu",
                             "estimated_cost", "cdr_percent", "tender_fee", "pec_category",
                             "pec_codes", "closing_at")} | {"status": "New", "is_sample": False})
    if tenders:
        n, err = supabase_upsert("tenders", tenders, "id")
        log("civil_analyst", "ok" if n else "skipped", f"upserted {n} tenders" if n else f"not stored: {err}")
    if corrigendums:
        n, err = supabase_upsert("corrigendums", corrigendums, "id")
        log("civil_analyst", "ok" if n else "skipped", f"linked {n} corrigendums" if n else f"not stored: {err}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
