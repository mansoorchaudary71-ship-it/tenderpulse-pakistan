"""Agent 2 — E-Paper Cropper (SRS §3).

Newspaper collection is permission-gated. Dawn and Express terms prohibit
republication/redistribution without prior written permission; Jang and
Nawaiwaqt automated-use permission was not verified on 2027-01-01.
Therefore EPAPER_URLS alone never enables collection: the owner must also
set EPAPER_TERMS_CONFIRMED=1 after obtaining publisher permission.

When enabled, only official publisher hosts are accepted, at most four
pages per run, image/PDF only, and pages go to the private tender-cutouts
bucket as review proof — never a public republication. Extracted tenders
go through moderation; official portal auto-publish does not apply here.
"""
import hashlib
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from common import env, fetch, guard, log

OFFICIAL_HOSTS = {
    "jang": {"jang.com.pk", "www.jang.com.pk", "e.jang.com.pk", "ejang.jang.com.pk"},
    "dawn": {"dawn.com", "www.dawn.com", "epaper.dawn.com"},
    "nawaiwaqt": {"nawaiwaqt.com.pk", "www.nawaiwaqt.com.pk"},
    "express": {"express.com.pk", "www.express.com.pk"},
}
ALLOWED_TYPES = ("image/", "application/pdf")


def validate_source(source, url):
    key = source.strip().lower()
    if key not in OFFICIAL_HOSTS:
        return f"unknown newspaper source: {source}"
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https":
        return "e-paper URL must use https"
    if (parsed.hostname or "").lower() not in OFFICIAL_HOSTS[key]:
        return f"host is not an official {key} host"
    return None


def upload(path, data, content_type):
    url = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL")
    key = env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/storage/v1/object/tender-cutouts/{path}",
        data=data, method="POST",
        headers={"apikey": key, "Authorization": f"Bearer {key}",
                 "Content-Type": content_type or "application/octet-stream",
                 "x-upsert": "true"})
    try:
        urllib.request.urlopen(req, timeout=60).read()
        return None
    except Exception as e:
        return str(e)


def main():
    if not guard("epaper_cropper"):
        return 0
    raw = env("EPAPER_URLS")
    if not raw:
        log("epaper_cropper", "skipped",
            "EPAPER_URLS not configured. Newspaper sources remain disabled "
            "pending publisher permission. No fake cutouts created.")
        return 0
    if env("EPAPER_TERMS_CONFIRMED") != "1":
        log("epaper_cropper", "skipped",
            "EPAPER_TERMS_CONFIRMED is not 1 — publisher permission has not "
            "been confirmed, so no newspaper page was fetched.")
        return 0
    parts = [p for p in raw.split(",") if "=" in p][:4]
    for part in parts:
        source, url = [x.strip() for x in part.split("=", 1)]
        problem = validate_source(source, url)
        if problem:
            log("epaper_cropper", "skipped", f"{source}: {problem}")
            continue
        try:
            body, ctype = fetch(url, timeout=60)
            if not (ctype or "").lower().startswith(ALLOWED_TYPES):
                log("epaper_cropper", "skipped",
                    f"{source}: unsupported content type {ctype or 'unknown'}")
                continue
            day = datetime.now(timezone.utc).date().isoformat()
            ext = ".pdf" if "pdf" in (ctype or "") else ".img"
            name = f"{source.lower()}/{day}/{hashlib.sha256(body).hexdigest()[:16]}{ext}"
            err = upload(name, body, ctype)
            log("epaper_cropper", "ok" if not err else "error",
                f"{source}: {len(body)} bytes -> private tender-cutouts/{name}"
                if not err else f"{source} upload failed: {err}")
        except Exception as e:
            log("epaper_cropper", "error", f"{source} fetch failed: {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
