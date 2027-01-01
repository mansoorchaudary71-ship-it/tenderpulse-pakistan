import os
import sys
import unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(__file__))

import civil_analyst
import client_concierge as cc
import epaper_cropper


class DeliveryRulesTest(unittest.TestCase):
    def test_quiet_hours_overnight_pkt(self):
        pref = {"quiet_enabled": True, "quiet_start": "22:00", "quiet_end": "07:00"}
        # 19:30 UTC = 00:30 PKT next day -> quiet; 07:00 UTC = 12:00 PKT -> open.
        self.assertTrue(cc.in_quiet_hours(pref, datetime(2027, 1, 1, 19, 30, tzinfo=timezone.utc)))
        self.assertFalse(cc.in_quiet_hours(pref, datetime(2027, 1, 1, 7, 0, tzinfo=timezone.utc)))

    def test_daily_digest_waits_for_digest_time(self):
        pref = {"frequency": "daily", "digest_time": "12:00"}
        self.assertFalse(cc.digest_due(pref, datetime(2027, 1, 1, 5, 0, tzinfo=timezone.utc)))
        self.assertTrue(cc.digest_due(pref, datetime(2027, 1, 1, 7, 0, tzinfo=timezone.utc)))

    def test_weekly_digest_respects_last_sent(self):
        pref = {"frequency": "weekly", "digest_time": "12:00",
                "last_digest_sent_at": "2027-01-01T07:00:00+00:00"}
        self.assertFalse(cc.digest_due(pref, datetime(2027, 1, 3, 7, 0, tzinfo=timezone.utc)))
        self.assertTrue(cc.digest_due(pref, datetime(2027, 1, 8, 7, 0, tzinfo=timezone.utc)))

    def test_missing_channel_env_is_clean_skip(self):
        for key in ("RESEND_API_KEY", "DIGEST_FROM_EMAIL", "WHATSAPP_ACCESS_TOKEN",
                    "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE_NAME"):
            os.environ.pop(key, None)
        self.assertIn("missing", cc.send_email("a@example.com", [(80, {"title": "T"})], "k")[1])
        self.assertIn("missing", cc.send_whatsapp("+923001234567", [(80, {"title": "T"})])[1])


class EpaperGateTest(unittest.TestCase):
    def test_official_hosts_only(self):
        self.assertIsNone(epaper_cropper.validate_source("Dawn", "https://epaper.dawn.com/page"))
        self.assertIsNotNone(epaper_cropper.validate_source("Dawn", "https://example.com/page"))
        self.assertIsNotNone(epaper_cropper.validate_source("Jang", "http://jang.com.pk/page"))
        self.assertIsNotNone(epaper_cropper.validate_source("Unknown", "https://jang.com.pk/"))


class AnalystModerationTest(unittest.TestCase):
    def test_extraction_never_auto_publishes(self):
        row = civil_analyst.moderation_row(
            {"title": "Road work", "newspaper_name": "Jang", "confidence_score": 140},
            "Road work tender text")
        self.assertEqual(row["status"], "pending")
        self.assertEqual(row["verification_status"], "pending_review")
        self.assertFalse(row["raw_metadata"]["auto_published"])
        self.assertEqual(row["confidence_score"], 100)


class AuditUpsertSchemaTest(unittest.TestCase):
    def test_moderation_conflict_target_is_full_unique(self):
        schema = open(os.path.join(os.path.dirname(__file__), "..", "supabase", "schema.sql"),
                      encoding="utf-8").read()
        # Regression: partial index caused Postgres 42P10 on EPADS run #2.
        self.assertNotIn("on moderation_queue(source,external_id) where", schema)
        self.assertIn("add constraint moderation_source_external_key unique(source,external_id)", schema)
        self.assertIn("drop index if exists moderation_source_external_idx", schema)


if __name__ == "__main__":
    unittest.main()
