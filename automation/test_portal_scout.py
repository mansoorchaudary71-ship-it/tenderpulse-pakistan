import unittest
import urllib.error
from unittest.mock import patch

import portal_scout as scout

FIXTURE = """
<html><body><table id="GridView1">
<tr><th>Tender No</th><th>Tender Title</th><th>Department</th><th>District</th>
<th>Category</th><th>Published</th><th>Closing Date</th><th>Opening Date</th><th>Status</th></tr>
<tr><td>NIT-2027-001</td>
<td><a href="ViewTender.aspx?TenderID=ABC123&amp;utm_source=x">Construction of synthetic test road</a></td>
<td>Synthetic Works Department</td><td>Okara</td><td>Works</td>
<td>01/01/2027</td><td>15/01/2027 11:00 AM</td><td>15 Jan 2027 11:30 AM</td><td>Active</td></tr>
<tr><td>NIT-2027-001</td>
<td><a href="ViewTender.aspx?TenderID=ABC123">Construction of synthetic test road</a></td>
<td>Synthetic Works Department</td><td>Okara</td><td>Works</td>
<td>01/01/2027</td><td>15/01/2027 11:00 AM</td><td>15 Jan 2027 11:30 AM</td><td>Active</td></tr>
<tr><td></td><td><a href="javascript:__doPostBack('x','')">Supply of synthetic office equipment</a></td>
<td>Synthetic Agency</td><td></td><td>Goods</td><td></td><td>20-01-2027</td><td></td><td></td></tr>
</table></body></html>
"""


EPADS_FIXTURE = """
<html><body><h1>Open Opportunities (Procurements)</h1>
<table><tr><th>#</th><th>Procurement Title</th><th>Procurement Status</th>
<th>Type/Procedure</th><th>Details</th></tr>
<tr><td>1</td><td><a href="/opportunities/federal/procurements/123456">
Construction of synthetic federal building</a>
Synthetic Works Office (Synthetic Federal Authority) P123456</td>
<td>Published On: Wednesday, December 23, 2026 01:24 PM
Closing On: Monday, January 4, 2027 09:00 AM</td>
<td>Works Single Stage-One Envelope</td><td></td></tr>
<tr><td>2</td><td><a href="/opportunities/federal/procurements/123456">
Construction of synthetic federal building</a>
Synthetic Works Office (Synthetic Federal Authority) P123456</td>
<td>Published On: Wednesday, December 23, 2026 01:24 PM
Closing On: Monday, January 4, 2027 09:00 AM</td>
<td>Works Single Stage-One Envelope</td><td></td></tr>
<tr><td>3</td><td><a href="/opportunities/federal/procurements/654321">
Supply of synthetic federal equipment</a>
Synthetic Stores Office (Synthetic Federal Authority) P654321 Grievance Raised</td>
<td>Published On: Friday, January 1, 2027 03:35 PM Closing On: 17h 40m Left</td>
<td>Goods Single Stage-One Envelope</td><td></td></tr>
</table></body></html>
"""


class PortalScoutTests(unittest.TestCase):
    def test_parse_table_metadata_and_dedupe(self):
        rows = scout.parse_listing(FIXTURE, scout.DEFAULT_SOURCES[0][1])
        self.assertEqual(len(rows), 2)
        first = rows[0]
        self.assertEqual(first["reference"], "NIT-2027-001")
        self.assertEqual(first["department"], "Synthetic Works Department")
        self.assertEqual(first["district"], "Okara")
        self.assertEqual(first["province"], "Punjab")
        self.assertEqual(first["closing_at"], "2027-01-15")
        self.assertTrue(first["opening_at"].startswith("2027-01-15T11:30"))
        self.assertEqual(first["source_url"], "http://eproc.punjab.gov.pk/ViewTender.aspx?TenderID=ABC123")
        self.assertEqual(first["verification_status"], "verified")
        self.assertGreaterEqual(first["confidence_score"], 90)
        self.assertTrue(first["external_id"].startswith("PPRA-PB-"))

    def test_missing_fields_are_not_invented(self):
        rows = scout.parse_listing(FIXTURE, scout.DEFAULT_SOURCES[0][1])
        second = rows[1]
        self.assertIsNone(second["district"])
        self.assertIsNone(second["published_at"])
        self.assertIsNone(second["opening_at"])
        self.assertEqual(second["source_url"], scout.DEFAULT_SOURCES[0][1])

    def test_date_and_reference_parsing(self):
        self.assertEqual(scout.parse_date("15/01/2027 11:00 AM PKT"), "2027-01-15T11:00:00+05:00")
        self.assertEqual(scout.parse_date("15 January 2027"), "2027-01-15")
        self.assertIsNone(scout.parse_date("not a date"))
        self.assertEqual(scout.extract_reference("https://example.test/x?TenderID=XYZ-9", []), "XYZ-9")

    def test_default_and_disabled_sources(self):
        self.assertEqual(scout.configured_sources(""), scout.DEFAULT_SOURCES)
        self.assertEqual(
            scout.DEFAULT_SOURCES,
            [("Punjab PPRA", "http://eproc.punjab.gov.pk/ActiveTenders.aspx"),
             ("Federal PPRA EPADS", "https://epads.gov.pk/")])
        self.assertEqual(scout.configured_sources("off"), [])
        self.assertEqual(
            scout.configured_sources("Punjab PPRA=https://example.test/list"),
            [("Punjab PPRA", "https://example.test/list")],
        )

    def test_auto_publish_rows_are_approved_audit_not_pending(self):
        record = scout.parse_listing(FIXTURE, scout.DEFAULT_SOURCES[0][1])[0]
        tender = scout.tender_row(record)
        row = scout.moderation_row(record, scout.DEFAULT_SOURCES[0][1])
        self.assertEqual(tender["id"], record["external_id"])
        self.assertEqual(tender["verification_status"], "verified")
        self.assertEqual(tender["raw_url"], record["source_url"])
        self.assertEqual(row["status"], "approved")
        self.assertEqual(row["published_tender_id"], record["external_id"])
        self.assertEqual(row["verification_status"], "verified")
        self.assertTrue(row["raw_metadata"]["auto_published"])
        self.assertEqual(row["raw_metadata"]["attribution"], "Punjab PPRA")

    def test_parse_epads_listing_metadata_and_dedupe(self):
        source, url = scout.DEFAULT_SOURCES[1]
        rows = scout.parse_listing(EPADS_FIXTURE, url, source)
        self.assertEqual(len(rows), 2)
        first = rows[0]
        self.assertEqual(first["external_id"], "P123456")
        self.assertEqual(first["reference"], "P123456")
        self.assertEqual(
            first["department"],
            "Synthetic Works Office (Synthetic Federal Authority)")
        self.assertIsNone(first["province"])
        self.assertEqual(first["jurisdiction"], "Federal")
        self.assertEqual(first["category"], "Works")
        self.assertEqual(first["procedure"], "Single Stage-One Envelope")
        self.assertEqual(first["closing_at"], "2027-01-04")
        self.assertTrue(first["published_at"].startswith("2026-12-23T13:24"))
        self.assertEqual(
            first["source_url"],
            "https://epads.gov.pk/opportunities/federal/procurements/123456")
        self.assertEqual(first["verification_status"], "verified")
        self.assertGreaterEqual(first["confidence_score"], 90)
        self.assertEqual(rows[1]["verification_status"], "pending_review")
        self.assertIsNone(rows[1]["closing_at"])
        self.assertEqual(rows[1]["status_text"], "17h 40m Left")

    def test_epads_auto_publish_audit_has_no_contact_fields(self):
        source, url = scout.DEFAULT_SOURCES[1]
        record = scout.parse_listing(EPADS_FIXTURE, url, source)[0]
        row = scout.moderation_row(record, url)
        self.assertEqual(row["status"], "approved")
        self.assertEqual(row["published_tender_id"], "P123456")
        self.assertEqual(row["raw_metadata"]["jurisdiction"], "Federal")
        self.assertEqual(row["raw_metadata"]["procedure"], "Single Stage-One Envelope")
        self.assertEqual(row["raw_metadata"]["parser"], "portal_scout_epads")
        serialized = str(row).lower()
        for forbidden in ("contact", "email", "phone"):
            self.assertNotIn(forbidden, serialized)

    def test_punjab_timeout_continues_to_epads_fallback(self):
        def fake_fetch(url, timeout, max_bytes):
            if "eproc.punjab.gov.pk" in url:
                raise TimeoutError("timed out")
            return EPADS_FIXTURE.encode(), "text/html"

        with patch.object(scout, "guard", return_value=True), \
                patch.object(scout, "configured_sources", return_value=scout.DEFAULT_SOURCES), \
                patch.object(scout, "fetch", side_effect=fake_fetch) as fetch, \
                patch.object(scout, "supabase_select", return_value=([], None)), \
                patch.object(scout, "supabase_upsert", side_effect=[(2, None), (2, None)]) as upsert, \
                patch.object(scout, "log"):
            self.assertEqual(scout.main(), 0)
        self.assertEqual(fetch.call_count, 2)
        self.assertEqual(upsert.call_count, 2)
        tender_rows = upsert.call_args_list[0].args[1]
        audit_rows = upsert.call_args_list[1].args[1]
        self.assertEqual(upsert.call_args_list[0].args[0], "tenders")
        self.assertEqual([row["id"] for row in tender_rows], ["P123456", "P654321"])
        self.assertEqual(tender_rows[0]["verification_status"], "verified")
        self.assertEqual(tender_rows[1]["verification_status"], "pending_review")
        self.assertTrue(all(row["source"] == "Federal PPRA EPADS" for row in tender_rows))
        self.assertTrue(all(row["status"] == "approved" for row in audit_rows))

    def test_admin_rejected_row_is_not_resurrected(self):
        def fake_fetch(url, timeout, max_bytes):
            return EPADS_FIXTURE.encode(), "text/html"

        audit = [{"source": "Federal PPRA EPADS", "external_id": "P123456",
                  "status": "rejected"}]
        with patch.object(scout, "guard", return_value=True), \
                patch.object(scout, "configured_sources",
                             return_value=[scout.DEFAULT_SOURCES[1]]), \
                patch.object(scout, "fetch", side_effect=fake_fetch), \
                patch.object(scout, "supabase_select", return_value=(audit, None)), \
                patch.object(scout, "supabase_upsert",
                             side_effect=[(1, None), (1, None)]) as upsert, \
                patch.object(scout, "log"):
            self.assertEqual(scout.main(), 0)
        tender_rows = upsert.call_args_list[0].args[1]
        self.assertEqual([row["id"] for row in tender_rows], ["P654321"])

    def test_block_stops_without_retry(self):
        error = urllib.error.HTTPError("https://example.test", 403, "Forbidden", {}, None)
        with patch.object(scout, "fetch", side_effect=error) as fetch, patch.object(scout, "log") as log:
            self.assertEqual(scout.run_source("Punjab PPRA", "https://example.test"), [])
        fetch.assert_called_once()
        self.assertEqual(log.call_args.args[1], "blocked")


if __name__ == "__main__":
    unittest.main()
