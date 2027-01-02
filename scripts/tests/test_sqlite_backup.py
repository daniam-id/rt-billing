import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "sqlite-backup.py"


class BackupTests(unittest.TestCase):
    def test_live_wal_backup_contains_committed_ledger_only(self):
        with tempfile.TemporaryDirectory(prefix="rt-billing-backup-test-") as directory:
            source = Path(directory) / "source.db"
            destination = Path(directory) / "backup.db"
            with sqlite3.connect(source) as connection:
                connection.execute("PRAGMA journal_mode=WAL")
                connection.executescript('''
                    CREATE TABLE Household (id TEXT PRIMARY KEY);
                    CREATE TABLE BillRecord (
                      id TEXT PRIMARY KEY, householdId TEXT REFERENCES Household(id),
                      totalAmount NUMERIC, paymentStat TEXT, paidAt TEXT);
                    INSERT INTO Household VALUES ('synthetic');
                    INSERT INTO BillRecord VALUES ('paid', 'synthetic', 14.75, 'Paid', '2026-12-10T20:00:00Z');
                    INSERT INTO BillRecord VALUES ('pending', 'synthetic', 100.25, 'Pending', NULL);
                ''')
                connection.execute("INSERT INTO Household VALUES ('uncommitted')")
                self.assertTrue(Path(f"{source}-wal").exists(), "live WAL sidecar should exist beside the source")
                result = subprocess.run([sys.executable, str(SCRIPT), str(source), str(destination)], capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                with sqlite3.connect(destination) as restored:
                    self.assertEqual(restored.execute("SELECT * FROM Household").fetchall(), [('synthetic',)])
                    self.assertEqual(restored.execute("SELECT * FROM BillRecord ORDER BY id").fetchall(), [
                        ('paid', 'synthetic', 14.75, 'Paid', '2026-12-10T20:00:00Z'),
                        ('pending', 'synthetic', 100.25, 'Pending', None),
                    ])
                    self.assertEqual(restored.execute("PRAGMA integrity_check").fetchall(), [('ok',)])
                    self.assertEqual(restored.execute("PRAGMA foreign_key_check").fetchall(), [])
                    journal_mode = restored.execute("PRAGMA journal_mode").fetchone()[0]
                    self.assertIn(journal_mode, ("wal", "delete"))
                connection.rollback()

    def test_missing_source_and_existing_destination_are_not_modified(self):
        with tempfile.TemporaryDirectory(prefix="rt-billing-backup-test-") as directory:
            source = Path(directory) / "source.db"
            destination = Path(directory) / "existing.db"
            destination.write_bytes(b"keep existing artifact")
            missing = subprocess.run([sys.executable, str(SCRIPT), str(source), str(destination)], capture_output=True)
            self.assertNotEqual(missing.returncode, 0)
            self.assertFalse(source.exists())
            with sqlite3.connect(source) as connection:
                connection.execute("CREATE TABLE fixture (id TEXT)")
            exists = subprocess.run([sys.executable, str(SCRIPT), str(source), str(destination)], capture_output=True)
            self.assertNotEqual(exists.returncode, 0)
            self.assertEqual(destination.read_bytes(), b"keep existing artifact")


if __name__ == "__main__":
    unittest.main()
