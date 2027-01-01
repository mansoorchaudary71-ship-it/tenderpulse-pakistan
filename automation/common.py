"""Shared helpers for TenderPulse agents. Stdlib only, zero-cost tiers.
No keys -> agents log a clear skip and insert nothing. Never fake data."""
import json, os, urllib.request, urllib.error

def env(name):
    return os.getenv(name, "").strip()

def log(agent, status, message):
    print(f"[{agent}] {status}: {message}")
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if url and key:
        try:
            req = urllib.request.Request(
                url.rstrip("/") + "/rest/v1/agent_logs",
                data=json.dumps({"agent": agent, "status": status, "message": message[:500]}).encode(),
                headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                method="POST")
            urllib.request.urlopen(req, timeout=20).read()
        except Exception as e:  # logging must never crash the agent
            print(f"[{agent}] agent_logs write failed: {e}")

def supabase_upsert(table, rows, on_conflict):
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return None, "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{table}?on_conflict={on_conflict}",
        data=json.dumps(rows).encode(),
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "Prefer": "resolution=merge-duplicates,return=minimal"},
        method="POST")
    try:
        urllib.request.urlopen(req, timeout=30).read()
        return len(rows), None
    except urllib.error.HTTPError as e:
        return None, f"HTTP {e.code}: {e.read()[:300]!r}"

def supabase_select(table, query="select=*"):
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return None, "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{table}?{query}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"})
    try:
        return json.loads(urllib.request.urlopen(req, timeout=30).read()), None
    except Exception as e:
        return None, str(e)

def fetch(url, timeout=20, max_bytes=2_000_000):
    """One respectful public-page request: identifiable UA/contact,
    bounded timeout and response size. HTTP errors propagate so callers
    can stop on 401/403/429 without bypass or retry."""
    req = urllib.request.Request(url, headers={
        "User-Agent": "TenderPulseAgent/1.0 (+https://github.com/mansoorchaudary71-ship-it/tenderpulse-pakistan; contact: mansoorchaudary71@gmail.com)",
        "Accept": "text/html,application/xhtml+xml,text/plain;q=0.8",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = r.read(max_bytes + 1)
        if len(body) > max_bytes:
            raise ValueError(f"response exceeds {max_bytes} byte cap")
        return body, r.headers.get_content_type()


def agent_enabled(agent):
    """Admin kill switch (SRS §9): env AGENT_KILL_<NAME>=1 wins; otherwise
    the agent_controls table in Supabase. Unreachable table -> enabled,
    so a config outage never silently stops ingestion."""
    if env(f"AGENT_KILL_{agent.upper()}") in ("1", "true", "yes"):
        return False
    rows, err = supabase_select("agent_controls", f"select=enabled&agent=eq.{agent}")
    if err or not rows:
        return True
    return bool(rows[0].get("enabled", True))

def guard(agent):
    """Call at agent start: returns False (and logs) when stopped."""
    if agent_enabled(agent):
        return True
    log(agent, "stopped", "Stopped by admin kill switch (agent_controls / AGENT_KILL env). No work done.")
    return False

def supabase_insert(table, row):
    """Insert one row and return it. Unique conflicts return (None, 'duplicate')."""
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return None, "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{table}",
        data=json.dumps(row).encode(),
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "Prefer": "return=representation"},
        method="POST")
    try:
        rows = json.loads(urllib.request.urlopen(req, timeout=30).read() or b"[]")
        return (rows[0] if rows else {}), None
    except urllib.error.HTTPError as e:
        body = e.read()[:300].decode("utf-8", "replace")
        return None, "duplicate" if e.code == 409 or "23505" in body else f"HTTP {e.code}: {body}"
    except Exception as e:
        return None, str(e)

def supabase_update(table, query, patch):
    url, key = env("SUPABASE_URL") or env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    if not (url and key):
        return "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY missing"
    req = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{table}?{query}",
        data=json.dumps(patch).encode(),
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "Prefer": "return=minimal"},
        method="PATCH")
    try:
        urllib.request.urlopen(req, timeout=30).read()
        return None
    except Exception as e:
        return str(e)
