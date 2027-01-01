"""Agent 1 — Portal Scout (first real source: Punjab PPRA).

Owner decision (2027-01-01): proceed without permission because verification
found no published permission and no explicit prohibition. This code does
not claim permission exists. It reads one public listing page per configured
source per run, extracts factual metadata only, attributes the official
source with an original link, and stores rows in moderation_queue as
pending_review. It never auto-publishes, logs in, bypasses CAPTCHA/403/429,
or bulk-downloads bidding documents/PDFs.

Default when PORTAL_URLS is absent:
  Punjab PPRA=http://eproc.punjab.gov.pk/ActiveTenders.aspx
PORTAL_URLS may override with Name=URL entries or disable with off/none.
"""
import hashlib, html, re, sys, urllib.error
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from common import env, fetch, guard, log, supabase_upsert

DEFAULT_SOURCES = [("Punjab PPRA", "http://eproc.punjab.gov.pk/ActiveTenders.aspx")]
MAX_ROWS_PER_SOURCE = 500
BLOCKED_STATUSES = {401, 403, 429}
HEADER_ALIASES = {
    "title": ("tender title", "title", "subject", "description", "tender name", "name of work", "work name", "procurement title"),
    "department": ("department", "agency", "procuring agency", "organization", "organisation", "authority", "office"),
    "district": ("district", "city", "location"),
    "closing": ("closing date", "closing", "deadline", "submission date", "last date", "bid submission"),
    "opening": ("opening date", "opening", "bid opening"),
    "published": ("published", "publication date", "advertised", "posted", "upload date", "tender date"),
    "category": ("category", "type", "procurement type", "work type"),
    "status": ("status",),
    "reference": ("nit", "tender no", "tender number", "reference", "ref no", "tender id", "id"),
}
DATE_FORMATS = (
    "%d/%m/%Y %I:%M %p", "%d/%m/%Y %H:%M", "%d/%m/%Y",
    "%d-%m-%Y %I:%M %p", "%d-%m-%Y %H:%M", "%d-%m-%Y",
    "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d",
    "%d %b %Y %I:%M %p", "%d %b %Y", "%d %B %Y %I:%M %p", "%d %B %Y",
    "%b %d, %Y %I:%M %p", "%b %d, %Y", "%B %d, %Y %I:%M %p", "%B %d, %Y",
    "%m/%d/%Y %I:%M %p", "%m/%d/%Y",
)

def clean_text(value):
    value = html.unescape(re.sub(r"<[^>]+>", " ", value or ""))
    return re.sub(r"\s+", " ", value).strip(" \t\r\n|")

def parse_date(value):
    """Parse a factual listing date; return ISO string or None, never guess."""
    text = clean_text(value)
    if not text:
        return None
    text = re.sub(r"\b(PKT|PST|Pakistan Standard Time)\b", "", text, flags=re.I)
    text = re.sub(r"^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s+", "", text, flags=re.I)
    text = re.sub(r"\s+", " ", text).strip(" ,")
    candidates = [text]
    for pattern in (r"\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)?",
                    r"\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}(?:\s+\d{1,2}:\d{2}\s*(?:AM|PM)?)?"):
        match = re.search(pattern, text, re.I)
        if match and match.group(0) != text:
            candidates.append(match.group(0))
    for candidate in candidates:
        normalized = candidate.replace(".", "").upper()
        normalized = re.sub(r"\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)([A-Z]*)\b",
                            lambda m: (m.group(1) + m.group(2)).title(), normalized)
        for fmt in DATE_FORMATS:
            try:
                parsed = datetime.strptime(normalized, fmt)
            except ValueError:
                continue
            if "%H" in fmt or "%I" in fmt:
                return parsed.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "+05:00")
            return parsed.date().isoformat()
    return None

def canonical_url(url, base):
    absolute = urljoin(base, html.unescape((url or "").strip()))
    parts = urlsplit(absolute)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        return ""
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith(("utm_", "__")) and "session" not in k.lower()]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, urlencode(sorted(query)), ""))

def extract_reference(url, texts):
    for key, value in parse_qsl(urlsplit(url).query):
        if re.search(r"tender|nit|reference|ref|^id$", key, re.I) and clean_text(value):
            return clean_text(value)[:120]
    for text in texts:
        match = re.search(r"\b(?:NIT|Tender|Reference|Ref\.?)\s*(?:No\.?|Number|ID)?\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9/_.-]{2,})", text or "", re.I)
        if match:
            return match.group(1).strip(" .")[:120]
    return ""

def stable_external_id(source, reference, original_url, title, department, closing):
    basis = reference or original_url or "|".join([title, department, closing or ""])
    digest = hashlib.sha256(f"{source}|{basis}".encode()).hexdigest()[:20].upper()
    return f"{'PPRA-PB' if source == 'Punjab PPRA' else 'PORTAL'}-{digest}"

class _TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows, self.links = [], []
        self._row = self._cell = self._link = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "tr":
            self._row = []
        elif tag in ("td", "th") and self._row is not None:
            self._cell = {"text": [], "links": [], "header": tag == "th"}
        elif tag == "a":
            self._link = {"href": attrs.get("href", ""), "text": []}
    def handle_data(self, data):
        if self._cell is not None:
            self._cell["text"].append(data)
        if self._link is not None:
            self._link["text"].append(data)
    def handle_endtag(self, tag):
        if tag == "a" and self._link is not None:
            link = {"href": self._link["href"], "text": clean_text(" ".join(self._link["text"]))}
            self.links.append(link)
            if self._cell is not None:
                self._cell["links"].append(link)
            self._link = None
        elif tag in ("td", "th") and self._cell is not None and self._row is not None:
            self._cell["text"] = clean_text(" ".join(self._cell["text"]))
            self._row.append(self._cell); self._cell = None
        elif tag == "tr" and self._row is not None:
            if self._row:
                self.rows.append(self._row)
            self._row = None

def _header_field(text):
    normalized = re.sub(r"\s+", " ", re.sub(r"[^a-z ]", " ", clean_text(text).lower())).strip()
    for field, aliases in HEADER_ALIASES.items():
        if normalized in aliases or any(normalized.startswith(alias + " ") for alias in aliases):
            return field
    return ""

def _confidence(record):
    score = 35
    if record.get("department"): score += 15
    if record.get("closing_at"): score += 20
    if record.get("reference"): score += 15
    score += 3 * sum(1 for f in ("district", "category", "published_at", "opening_at") if record.get(f))
    return min(score, 95)

def _record(source, base_url, title, department="", district="", closing="", opening="",
            published="", category="", status="", reference="", href=""):
    title = clean_text(title)[:300]
    if len(title) < 8:
        return None
    original_url = canonical_url(href, base_url) if href and not href.lower().startswith("javascript:") else canonical_url(base_url, base_url)
    reference = clean_text(reference)[:120] or extract_reference(original_url, [title])
    closing_iso = parse_date(closing)
    record = {
        "title": title, "department": clean_text(department)[:200] or None,
        "province": "Punjab" if source == "Punjab PPRA" else None,
        "district": clean_text(district)[:120] or None,
        "closing_at": closing_iso[:10] if closing_iso else None,
        "opening_at": parse_date(opening), "published_at": parse_date(published),
        "category": clean_text(category)[:120] or None, "source": source,
        "source_url": original_url, "reference": reference or None,
        "status_text": clean_text(status)[:80] or None,
        "verification_status": "pending_review",
    }
    record["external_id"] = stable_external_id(source, reference, original_url, title, record["department"] or "", record["closing_at"])
    record["confidence_score"] = _confidence(record)
    return record

def parse_listing(page_html, base_url, source="Punjab PPRA"):
    parser = _TableParser(); parser.feed(page_html or "")
    records, header_map = [], {}
    for row in parser.rows:
        texts = [cell["text"] for cell in row]
        mapped = [_header_field(text) for text in texts]
        if sum(1 for field in mapped if field) >= 2 and "title" in mapped:
            header_map = {i: f for i, f in enumerate(mapped) if f}; continue
        if header_map and len(row) >= 2:
            values, href = {}, ""
            for index, cell in enumerate(row):
                field = header_map.get(index)
                if field and cell["text"]: values[field] = cell["text"]
                if cell["links"] and not href:
                    href = cell["links"][0]["href"]
                    if not values.get("title") and cell["links"][0]["text"]:
                        values["title"] = cell["links"][0]["text"]
            record = _record(source, base_url, values.get("title", ""), values.get("department", ""),
                             values.get("district", ""), values.get("closing", ""), values.get("opening", ""),
                             values.get("published", ""), values.get("category", ""), values.get("status", ""),
                             values.get("reference", ""), href)
            if record:
                records.append(record); continue
        links = [link for cell in row for link in cell["links"] if len(link["text"]) >= 8]
        if links:
            title_link = max(links, key=lambda link: len(link["text"]))
            dates = [text for text in texts if parse_date(text)]
            others = [text for text in texts if text and text != title_link["text"] and text not in dates]
            record = _record(source, base_url, title_link["text"], department=others[0] if others else "",
                             closing=dates[-1] if dates else "", published=dates[0] if len(dates) > 1 else "",
                             href=title_link["href"])
            if record: records.append(record)
    if not records:
        for link in parser.links:
            if len(link["text"]) >= 12 and re.search(r"tender|procurement|bid|eoi|rfp", link["text"] + link["href"], re.I):
                record = _record(source, base_url, link["text"], href=link["href"])
                if record: records.append(record)
    return list({r["external_id"]: r for r in records}.values())[:MAX_ROWS_PER_SOURCE]

def configured_sources(raw=None):
    raw = env("PORTAL_URLS") if raw is None else raw.strip()
    if not raw: return list(DEFAULT_SOURCES)
    if raw.lower() in ("off", "disabled", "none", "false", "0"): return []
    sources = []
    for part in raw.split(","):
        part = part.strip()
        if not part: continue
        if "=" in part and not part.lower().startswith(("http://", "https://")):
            name, url = [value.strip() for value in part.split("=", 1)]
        else:
            name, url = "Configured portal", part
        if url.lower().startswith(("http://", "https://")):
            sources.append((name or "Configured portal", url))
    return sources

def moderation_row(record, listing_url):
    return {
        "title": record["title"], "department": record.get("department"),
        "province": record.get("province"), "district": record.get("district"),
        "closing_at": record.get("closing_at"), "opening_at": record.get("opening_at"),
        "published_at": record.get("published_at"), "category": record.get("category"),
        "source": record["source"], "source_url": record["source_url"],
        "external_id": record["external_id"], "verification_status": "pending_review",
        "confidence_score": record["confidence_score"],
        "note": f"Public listing metadata attributed to {record['source']}. Original: {record['source_url']}",
        "raw_metadata": {"reference": record.get("reference"), "status_text": record.get("status_text"),
                         "listing_url": listing_url, "attribution": record["source"], "parser": "portal_scout"},
        # status omitted: insert defaults pending; re-run must not reset admin decision.
    }

def run_source(source, url):
    try:
        body, content_type = fetch(url, timeout=20, max_bytes=2_000_000)
    except urllib.error.HTTPError as error:
        label = "blocked" if error.code in BLOCKED_STATUSES else "error"
        log("portal_scout", label, f"{source}: HTTP {error.code}; stopped without bypass or retry.")
        return []
    except Exception as error:
        log("portal_scout", "error", f"{source}: fetch failed ({error}); no rows stored.")
        return []
    if content_type and "html" not in content_type.lower() and "text" not in content_type.lower():
        log("portal_scout", "error", f"{source}: unexpected content type {content_type}; no rows stored.")
        return []
    records = parse_listing(body.decode("utf-8", "ignore"), url, source)
    log("portal_scout", "ok", f"{source}: parsed {len(records)} public listing row(s) from one request to {url}")
    return [moderation_row(record, url) for record in records]

def main():
    if not guard("portal_scout"): return 0
    sources = configured_sources()
    if not sources:
        log("portal_scout", "skipped", "PORTAL_URLS disables portal ingestion. No request made."); return 0
    rows = []
    for source, url in sources:
        rows.extend(run_source(source, url))
    rows = list({row["external_id"]: row for row in rows}.values())
    if not rows:
        log("portal_scout", "skipped", "No public listing rows parsed/stored. No fake data inserted."); return 0
    count, error = supabase_upsert("moderation_queue", rows, "source,external_id")
    log("portal_scout", "ok" if count else "error",
        f"Upserted {count} pending_review moderation row(s); admin approval required before publish." if count else f"Moderation rows not stored: {error}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
