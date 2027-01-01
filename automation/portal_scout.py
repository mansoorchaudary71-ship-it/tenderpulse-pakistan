"""Agent 1 — Portal Scout: fetch configured PPRA/EPADS listing pages,
extract tender links, dedupe by URL/ID, upsert skeleton rows to Supabase.
Configure PORTAL_URLS="Federal PPRA=https://...,Punjab PPRA=https://..."
Respect each portal's robots.txt/ToS; owner verifies URLs before enabling.
Without PORTAL_URLS or Supabase keys it skips cleanly — no fake tenders."""
import hashlib, html, re, sys
from urllib.parse import urljoin
from common import env, fetch, guard, log, supabase_upsert

def parse_links(page_html, base):
    seen, out = set(), []
    for href, text in re.findall(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', page_html, re.I | re.S):
        title = html.unescape(re.sub(r"<[^>]+>", " ", text)).strip()
        title = re.sub(r"\s+", " ", title)
        if len(title) < 12 or not re.search(r"tender|procurement|bid|eoi|rfp", title + href, re.I):
            continue
        url = urljoin(base, href)
        if url in seen:
            continue
        seen.add(url)
        out.append({"url": url, "title": title[:300]})
    return out

def main():
    if not guard("portal_scout"):
        return 0
    raw = env("PORTAL_URLS")
    if not raw:
        log("portal_scout", "skipped", "PORTAL_URLS not configured (owner: add verified PPRA/EPADS listing URLs). No fake data inserted.")
        return 0
    rows = []
    for part in raw.split(","):
        if "=" not in part:
            continue
        source, url = [x.strip() for x in part.split("=", 1)]
        try:
            body, _ = fetch(url)
            links = parse_links(body.decode("utf-8", "ignore"), url)
            for link in links:
                tid = "TP-" + hashlib.sha1(link["url"].encode()).hexdigest()[:12].upper()
                rows.append({"id": tid, "source": source, "title": link["title"],
                             "raw_url": link["url"], "status": "New", "is_sample": False})
            log("portal_scout", "ok", f"{source}: {len(links)} tender links from {url}")
        except Exception as e:
            log("portal_scout", "error", f"{source} fetch failed: {e}")
    if rows:
        n, err = supabase_upsert("tenders", rows, "id")
        log("portal_scout", "ok" if n else "skipped", f"upserted {n} rows" if n else f"not stored: {err}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
