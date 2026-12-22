import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from backend import storage
from backend.notices import preview


class CampusTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        storage.init(self.db)
        self.start = date.fromisoformat(storage.today())
        self.change = {
            "a": "104",
            "b": "105",
            "source": "Admin text",
            "start": storage.today(),
            "end": (self.start + timedelta(days=2)).isoformat(),
        }

    def publish(self, **kwargs):
        with self.db:
            storage.approve(self.db, self.change | kwargs)

    def test_preview(self):
        result = preview(b"Registrar in room 105 from 12/03/2027 to 15/03/2027.")
        self.assertEqual(result["rooms"], ["104", "105"])
        self.assertEqual(result["dates"], ["2027-03-12", "2027-03-15"])
        partial = preview(b"Accounts and Library swap rooms 103 and 102 on 2027-02-03.")
        self.assertEqual(partial["rooms"], ["103", "102"])
        self.assertEqual(partial["dates"], [])
        self.assertFalse(storage.state(self.db)["notices"])

    def test_ambiguous(self):
        self.assertFalse(preview(b"101, 102, 103")["rooms"])
        self.assertFalse(preview(b"Registrar 1105")["rooms"])
        with self.assertRaises(ValueError):
            preview(b" ")

    def test_calendar(self):
        self.publish()
        self.assertNotIn("source", storage.state(self.db)["notices"][0])
        self.assertEqual(len(storage.state(self.db, True)["notices"]), 1)
        for diff, count in [(-1, 0), (0, 1), (2, 1), (3, 0)]:
            with patch(
                "backend.storage.today",
                return_value=(self.start + timedelta(days=diff)).isoformat(),
            ):
                self.assertEqual(len(storage.state(self.db)["notices"]), count)

    def test_collision(self):
        self.publish()
        self.publish(a="102", b="103")
        for args in [
            {"a": "102"},
            {"a": "105", "b": "103"},
            {"a": "104", "b": "104"},
            {"a": "gate"},
            {"start": self.change["end"]},
        ]:
            with self.assertRaises(ValueError):
                self.publish(**args)
        self.assertEqual(len(storage.state(self.db)["notices"]), 2)


if __name__ == "__main__":
    unittest.main()
