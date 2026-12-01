"""The page logic must give the same answers as the command-line skill for the same package data.
Run: python3 -m unittest tests/test_parity.py   (needs node and `pip install holidays`)"""
import datetime as dt
import json
import os
import subprocess
import sys
import unittest

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.environ.get("HG_CLI_DIR", "/home/claude/work/lsf/gtm-coding-agent/skills/holiday-guard"))
import holiday_guard as cli  # noqa: E402

CODES = "US,GB,IN,AE,SA,DE,IL,EG,JP,BR,ID,NG"
WINDOWS = [("2026-12-20", "2027-01-05"), ("2027-03-01", "2027-04-15"), ("2028-01-01", "2028-02-10"),
           ("2026-06-01", "2026-07-10")]


def web(codes, start, end):
    out = subprocess.run(["node", os.path.join(HERE, "dump.js"), codes, start, end],
                         capture_output=True, text=True, timeout=60, check=True).stdout
    return json.loads(out)


class Parity(unittest.TestCase):
    def test_same_answers_as_command_line(self):
        for start, end in WINDOWS:
            a, b = dt.date.fromisoformat(start), dt.date.fromisoformat(end)
            dates = [a + dt.timedelta(days=i) for i in range((b - a).days + 1)]
            py = cli.check(CODES.split(","), dates)
            js = web(CODES, start, end)
            self.assertEqual(len(py), len(js))
            for p, j in zip(py, js):
                key = (p["date"], p["country"])
                self.assertEqual((j["date"], j["country"]), key)
                for f in ("state", "why", "moon", "weekend", "weekday"):
                    self.assertEqual(p[f], j[f], f"{f} differs for {key}")
                self.assertEqual(p.get("next_clear"), j.get("next_clear"), f"next_clear differs for {key}")

    def test_range_checks(self):
        self.assertIn("error", web("US", "2026-12-25", "2026-12-24"))
        self.assertIn("error", web("US", "2026-01-01", "2026-12-31"))   # longer than 92 days
        self.assertIn("error", web("US", "2025-12-25", "2025-12-26"))   # outside the data years


if __name__ == "__main__":
    unittest.main()
