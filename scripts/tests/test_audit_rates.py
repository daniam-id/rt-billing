import hashlib
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "audit-rates.py"


def run(path):
    return subprocess.run([sys.executable, str(SCRIPT), str(path)], capture_output=True, text=True)


class AuditRatesTests(unittest.TestCase):
    def database(self, directory, types, bills):
        path = Path(directory) / "ledger.db"
        connection = sqlite3.connect(path)
        connection.executescript('''
            CREATE TABLE "BillType" ("id" TEXT, "rtId" TEXT, "name" TEXT, "ratePerUnit" DECIMAL);
            CREATE TABLE "BillRecord" ("billTypeId" TEXT, "periodMonth" TEXT, "ratePerUnitSnapshot" DECIMAL,
              "totalAmount" DECIMAL, "paymentStat" TEXT);
        ''')
        connection.executemany('INSERT INTO "BillType" VALUES (?, ?, ?, ?)', types)
        connection.executemany('INSERT INTO "BillRecord" VALUES (?, ?, ?, ?, ?)', bills)
        connection.commit()
        connection.close()
        return path

    def test_flags_collapsed_rates_without_touching_the_database(self):
        with tempfile.TemporaryDirectory(prefix="rt-billing-audit-test-") as directory:
            path = self.database(directory, [
                ("security", "rt", "Keamanan", 55), ("water", "rt", "PDAM", 3500),
                ("starter", "rt", "Kebersihan", 0), ("small", "rt", "Kas", 500),
            ], [
                ("security", "2026-11", 50000, 50000, "Paid"),
                ("security", "2026-12", 55, 55, "Paid"), ("security", "2026-12", 55, 55, "Pending"),
                ("water", "2026-12", 3500, 87500, "Paid"),
            ])
            before = hashlib.sha256(path.read_bytes()).digest()
            result = run(path)
            self.assertEqual(result.returncode, 1, result.stderr)
            lines = result.stdout.splitlines()
            self.assertEqual(len(lines), 4)
            self.assertIn("PERIKSA\tRT rt\tKas", lines[0])
            self.assertIn("KUAT\tRT rt\tKeamanan\ttarif saat ini 55\tmungkin 55000", lines[1])
            self.assertIn("2 tagihan, 1 lunas, total tercatat 110", lines[2])
            self.assertIn("Perlu ditinjau: 3", lines[3])
            self.assertEqual(hashlib.sha256(path.read_bytes()).digest(), before)

    def test_clean_ledger_and_missing_file(self):
        with tempfile.TemporaryDirectory(prefix="rt-billing-audit-test-") as directory:
            self.assertEqual(run(self.database(directory, [("w", "rt", "PDAM", 3500)], [])).returncode, 0)
            missing = Path(directory) / "missing.db"
            self.assertEqual(run(missing).returncode, 2)
            self.assertFalse(missing.exists())


if __name__ == "__main__":
    unittest.main()
