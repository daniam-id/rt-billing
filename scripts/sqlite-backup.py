#!/usr/bin/env python3
"""Create a consistent SQLite backup, including committed WAL contents."""

import os
import sqlite3
import sys
import tempfile
from pathlib import Path


def backup(source: Path, destination: Path) -> None:
    if not source.is_file():
        raise FileNotFoundError(f"SQLite source does not exist: {source}")
    if source.resolve() == destination.resolve():
        raise ValueError("SQLite backup destination must differ from source")
    if not destination.parent.is_dir():
        raise FileNotFoundError(f"Destination directory does not exist: {destination.parent}")

    source_uri = f"{source.resolve().as_uri()}?mode=ro"
    temporary_path: Path | None = None
    try:
        with sqlite3.connect(source_uri, uri=True) as source_db:
            descriptor, temporary_name = tempfile.mkstemp(
                prefix=f".{destination.name}.", suffix=".tmp", dir=destination.parent
            )
            temporary_path = Path(temporary_name)
            os.close(descriptor)
            with sqlite3.connect(temporary_path) as backup_db:
                source_db.backup(backup_db)
                integrity = backup_db.execute("PRAGMA integrity_check").fetchone()
                if integrity != ("ok",):
                    raise sqlite3.DatabaseError(f"Backup integrity check failed: {integrity}")
            with temporary_path.open("rb") as backup_file:
                os.fsync(backup_file.fileno())
            os.link(temporary_path, destination)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def main() -> int:
    if len(sys.argv) != 3:
        print("Usage: sqlite-backup.py SOURCE_DB DESTINATION_DB", file=sys.stderr)
        return 2
    try:
        backup(Path(sys.argv[1]), Path(sys.argv[2]))
    except (OSError, ValueError, sqlite3.Error) as error:
        print(f"SQLite backup failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
