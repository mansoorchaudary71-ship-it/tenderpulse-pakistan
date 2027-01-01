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
        self.assertEqual(first["verification_status"], "pending_review")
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
        self.assertEqual(scout.configured_sources("off"), [])
        self.assertEqual(
            scout.configured_sources("Punjab PPRA=https://example.test/list"),
            [("Punjab PPRA", "https://example.test/list")],
        )

    def test_moderation_row_never_resets_admin_status(self):
        record = scout.parse_listing(FIXTURE, scout.DEFAULT_SOURCES[0][1])[0]
        row = scout.moderation_row(record, scout.DEFAULT_SOURCES[0][1])
        self.assertNotIn("status", row)
        self.assertEqual(row["verification_status"], "pending_review")
        self.assertEqual(row["raw_metadata"]["attribution"], "Punjab PPRA")

    def test_block_stops_without_retry(self):
        error = urllib.error.HTTPError("https://example.test", 403, "Forbidden", {}, None)
        with patch.object(scout, "fetch", side_effect=error) as fetch, patch.object(scout, "log") as log:
            self.assertEqual(scout.run_source("Punjab PPRA", "https://example.test"), [])
        fetch.assert_called_once()
        self.assertEqual(log.call_args.args[1], "blocked")


if __name__ == "__main__":
    unittest.main()
