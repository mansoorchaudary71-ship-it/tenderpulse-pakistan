"""Agent 2 — E-Paper Cropper: download configured e-paper tender pages
(EPAPER_URLS="Jang=https://...,Dawn=https://...") and store page images to
Supabase Storage bucket tender-cutouts for Agent 3 vision parsing.
Bounding-box cropping needs a vision model; pages are stored whole and
Agent 3 extracts structured fields. Publisher terms must be respected.
No URLs/keys -> clean skip, no fake cutouts."""
import hashlib, sys, urllib.request
from common import env, fetch, guard, log

def upload(path, data, content_type):
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/storage/v1/object/tender-cutouts/{path}",
        data=data, method="POST",
        headers={"apikey": key, "Authorization": f"Bearer {key}",
                 "Content-Type": content_type or "application/octet-stream", "x-upsert": "true"})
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
        log("epaper_cropper", "skipped", "EPAPER_URLS not configured (owner: add Jang/Dawn/Nawaiwaqt/Express e-paper URLs per publisher terms). No fake cutouts created.")
        return 0
    for part in raw.split(","):
        if "=" not in part:
            continue
        source, url = [x.strip() for x in part.split("=", 1)]
        try:
            body, ctype = fetch(url, timeout=60)
            name = f"{source.lower()}/{hashlib.sha1(url.encode()).hexdigest()[:12]}"
            err = upload(name, body, ctype)
            log("epaper_cropper", "ok" if not err else "error",
                f"{source}: {len(body)} bytes -> tender-cutouts/{name}" if not err else f"{source} upload failed: {err}")
        except Exception as e:
            log("epaper_cropper", "error", f"{source} fetch failed: {e}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
