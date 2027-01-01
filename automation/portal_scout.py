"""Agent 1 — Portal Scout (Punjab PPRA + Federal PPRA EPADS fallback).

Owner decision (2027-01-01): proceed without permission because verification
found no published permission and no explicit prohibition. This code does
not claim permission exists. It reads one public listing page per configured
source per run, extracts factual metadata only, attributes the official
source with an original link, and auto-publishes official-source rows to
live tenders with an approved moderation_queue audit record. No admin
approval step blocks publication. Admin-rejected/merged audit rows are
skipped so later runs do not resurrect removed tenders. It never logs in,
bypasses CAPTCHA/403/429, or bulk-downloads bidding documents/PDFs.

Defaults when PORTAL_URLS is absent, in order:
  Punjab PPRA=http://eproc.punjab.gov.pk/ActiveTenders.aspx
  Federal PPRA EPADS=https://epads.gov.pk/
The EPADS homepage is its public server-rendered "Open Opportunities
(Procurements)" listing. Workflow run #1 timed out on Punjab from GitHub
Actions and stored 0 rows; Punjab remains scheduled first and a timeout or
block on one source never prevents the next source from running.
PORTAL_URLS may override with Name=URL entries or disable with off/none.
"""
import hashlib, html, re, sys, urllib.error
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import parse_qsl, quote, urlencode, urljoin, urlsplit, urlunsplit
from common import env, fetch, guard, log, supabase_select, supabase_upsert

DEFAULT_SOURCES = [
    ("Punjab PPRA", "http://eproc.punjab.gov.pk/ActiveTenders.aspx"),
    ("Federal PPRA EPADS", "https://epads.gov.pk/"),
]
MAX_ROWS_PER_SOURCE = 500
MAX_ROWS_BY_SOURCE = {"Federal PPRA EPADS": 100}
MAX_BYTES_BY_SOURCE = {"Federal PPRA EPADS": 6_000_000}
EPADS_CATEGORIES = (
    "Non-Consultancy Services", "Consultancy Services", "Works", "Goods",
)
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
            published="", category="", status="", reference="", href="", province=None,
            external_id="", jurisdiction="", procedure=""):
    title = clean_text(title)[:300]
    if len(title) < 8:
        return None
    original_url = canonical_url(href, base_url) if href and not href.lower().startswith("javascript:") else canonical_url(base_url, base_url)
    reference = clean_text(reference)[:120] or extract_reference(original_url, [title])
    closing_iso = parse_date(closing)
    record = {
        "title": title, "department": clean_text(department)[:200] or None,
        "province": province if province is not None else ("Punjab" if source == "Punjab PPRA" else None),
        "district": clean_text(district)[:120] or None,
        "closing_at": closing_iso[:10] if closing_iso else None,
        "closing_datetime": (closing_iso if closing_iso and "T" in closing_iso
                             else f"{closing_iso}T23:59:59+05:00" if closing_iso else None),
        "opening_at": parse_date(opening), "published_at": parse_date(published),
        "category": clean_text(category)[:120] or None, "source": source,
        "source_url": original_url, "reference": reference or None,
        "status_text": clean_text(status)[:80] or None,
        "jurisdiction": clean_text(jurisdiction)[:80] or None,
        "procedure": clean_text(procedure)[:160] or None,
        "listing_url": canonical_url(base_url, base_url),
        "verification_status": "pending_review",
    }
    if (record["department"] and record["closing_at"] and record["reference"]
            and record["source_url"] and record["source_url"] != record["listing_url"]):
        record["verification_status"] = "verified"
    record["external_id"] = clean_text(external_id)[:120] or stable_external_id(
        source, reference, original_url, title, record["department"] or "", record["closing_at"])
    record["confidence_score"] = _confidence(record)
    return record

def _labelled_date(text, label):
    match = re.search(
        rf"{label}\s*:?\s*((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s+"
        r"[A-Za-z]{3,9}\s+\d{1,2},\s+\d{4}\s+\d{1,2}:\d{2}\s*(?:AM|PM))",
        text or "", re.I)
    return match.group(1) if match else ""

def parse_epads_listing(page_html, base_url, source="Federal PPRA EPADS"):
    """Parse the official EPADS homepage procurement table.

    Only listing metadata is read: title, organization/office, P-reference,
    published/closing dates, category/procedure and the original detail URL.
    Contact person/email/phone are neither present in this table nor stored.
    Province is left null; the detail path establishes Federal jurisdiction.
    """
    parser = _TableParser(); parser.feed(page_html or "")
    records = []
    for row in parser.rows:
        if len(row) < 4:
            continue
        title_cell = row[1]
        detail_links = [link for link in title_cell["links"]
                        if re.search(r"/opportunities/federal/procurements/\d+/?$", urlsplit(link["href"]).path)]
        if not detail_links:
            continue
        link = detail_links[0]
        title = clean_text(link["text"])
        cell_text = clean_text(title_cell["text"])
        reference_match = re.search(r"\b(P\d{5,})\b", cell_text)
        if not title or not reference_match:
            continue
        reference = reference_match.group(1)
        remainder = cell_text
        if remainder.lower().startswith(title.lower()):
            remainder = remainder[len(title):].strip()
        department = remainder.split(reference, 1)[0].strip(" -|")
        department = re.sub(r"\bGrievance Raised\b", "", department, flags=re.I).strip(" -|")
        status_text = clean_text(row[2]["text"])
        published = _labelled_date(status_text, "Published On")
        closing = _labelled_date(status_text, "Closing On")
        status = "Grievance Raised" if re.search(r"Grievance Raised", cell_text, re.I) else ""
        if not closing and "Closing On" in status_text:
            status = clean_text(status_text.split("Closing On", 1)[1].lstrip(" :"))[:80]
        type_text = clean_text(row[3]["text"])
        category = next((value for value in EPADS_CATEGORIES
                         if type_text.lower().startswith(value.lower())), "")
        procedure = type_text[len(category):].strip(" -|") if category else type_text
        record = _record(
            source, base_url, title, department=department, closing=closing,
            published=published, category=category, status=status,
            reference=reference, href=link["href"], province=None,
            external_id=reference, jurisdiction="Federal", procedure=procedure)
        if record:
            records.append(record)
    cap = MAX_ROWS_BY_SOURCE.get(source, MAX_ROWS_PER_SOURCE)
    return list({r["external_id"]: r for r in records}.values())[:cap]

def parse_listing(page_html, base_url, source="Punjab PPRA"):
    if "EPADS" in source.upper() or urlsplit(base_url).netloc.lower() == "epads.gov.pk":
        return parse_epads_listing(page_html, base_url, source)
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

def tender_row(record):
    """Live auto-published tender row for an official-source record."""
    scope_parts = [record.get("category"), record.get("procedure")]
    return {
        "id": record["external_id"], "source": record["source"],
        "source_external_id": record["external_id"],
        "province": record.get("province"), "district": record.get("district"),
        "department": record.get("department"), "title": record["title"],
        "category": record.get("category"),
        "closing_at": record.get("closing_datetime"),
        "opening_at": record.get("opening_at"),
        "published_at": record.get("published_at"),
        "status": record.get("status_text") or "New",
        "scope": " · ".join(part for part in scope_parts if part) or None,
        "raw_url": record["source_url"], "nit_number": record.get("reference"),
        "confidence_score": record["confidence_score"],
        "verification_status": record["verification_status"],
        "is_sample": False,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

def moderation_row(record, listing_url=None):
    """Approved audit record; official portal rows need no admin approval."""
    listing_url = listing_url or record.get("listing_url")
    return {
        "title": record["title"], "department": record.get("department"),
        "province": record.get("province"), "district": record.get("district"),
        "closing_at": record.get("closing_at"), "opening_at": record.get("opening_at"),
        "published_at": record.get("published_at"), "category": record.get("category"),
        "source": record["source"], "source_url": record["source_url"],
        "external_id": record["external_id"],
        "verification_status": record["verification_status"],
        "confidence_score": record["confidence_score"],
        "status": "approved", "published_tender_id": record["external_id"],
        "note": (f"Auto-published official-source metadata attributed to {record['source']}; "
                 f"no admin approval required. Original: {record['source_url']}"),
        "raw_metadata": {"reference": record.get("reference"), "status_text": record.get("status_text"),
                         "jurisdiction": record.get("jurisdiction"), "procedure": record.get("procedure"),
                         "listing_url": listing_url, "attribution": record["source"],
                         "auto_published": True,
                         "parser": "portal_scout_epads" if "EPADS" in record["source"].upper() else "portal_scout"},
    }

def blocked_audit_keys(records):
    """Return {(source, external_id)} an admin rejected/merged, or error."""
    if not records:
        return set(), None
    blocked = set()
    # Chunk the IN list so a 100-row EPADS page stays a modest query.
    for start in range(0, len(records), 50):
        chunk = records[start:start + 50]
        ids = ",".join(quote(record["external_id"], safe="") for record in chunk)
        rows, error = supabase_select(
            "moderation_queue",
            f"select=source,external_id,status&external_id=in.({ids})")
        if error:
            return None, error
        for row in rows or []:
            if row.get("status") in ("rejected", "merged"):
                blocked.add((row.get("source"), row.get("external_id")))
    return blocked, None

def run_source(source, url):
    try:
        body, content_type = fetch(
            url, timeout=20, max_bytes=MAX_BYTES_BY_SOURCE.get(source, 2_000_000))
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
    return records

def main():
    if not guard("portal_scout"): return 0
    sources = configured_sources()
    if not sources:
        log("portal_scout", "skipped", "PORTAL_URLS disables portal ingestion. No request made."); return 0
    records = []
    for source, url in sources:
        records.extend(run_source(source, url))
    records = list({(r["source"], r["external_id"]): r for r in records}.values())
    if not records:
        log("portal_scout", "skipped", "No public listing rows parsed/stored. No fake data inserted."); return 0
    blocked, error = blocked_audit_keys(records)
    if error:
        log("portal_scout", "error",
            f"Audit-status lookup failed; nothing auto-published to avoid resurrecting removed tenders: {error}")
        return 0
    publishable = [r for r in records if (r["source"], r["external_id"]) not in blocked]
    skipped = len(records) - len(publishable)
    if not publishable:
        log("portal_scout", "skipped",
            f"All {skipped} parsed row(s) were previously rejected/merged by admin; none republished.")
        return 0
    count, error = supabase_upsert(
        "tenders", [tender_row(record) for record in publishable], "id")
    if not count:
        log("portal_scout", "error", f"Live tenders not auto-published: {error}")
        return 0
    audit_count, audit_error = supabase_upsert(
        "moderation_queue", [moderation_row(record) for record in publishable],
        "source,external_id")
    if audit_error:
        log("portal_scout", "error",
            f"Auto-published {count} live tender(s), but audit rows failed: {audit_error}")
        return 0
    log("portal_scout", "ok",
        f"Auto-published {count} live tender(s) with {audit_count} approved audit row(s); "
        f"no admin approval required; skipped {skipped} admin-rejected/merged row(s).")
    return 0

if __name__ == "__main__":
    sys.exit(main())
