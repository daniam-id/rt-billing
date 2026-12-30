#!/usr/bin/env python3
"""List rates and bills that may have lost their thousands to the "55.000" parsing bug. Read-only.

Until 2026-12-30 the rate form read "55.000" as 55. Only one-dot input was accepted, so every
affected rate is above 0 and below 1000. A genuine small rate looks the same: a person must decide.
"""

import sqlite3
import sys
from collections import defaultdict
from pathlib import Path


def audit(database: Path) -> int:
    if not database.is_file():
        raise FileNotFoundError(f"SQLite database does not exist: {database}")
    connection = sqlite3.connect(f"{database.resolve().as_uri()}?mode=ro", uri=True)
    try:
        connection.execute("PRAGMA query_only = ON")
        types = connection.execute(
            'SELECT "id", "rtId", "name", "ratePerUnit" FROM "BillType" ORDER BY "rtId", "name"'
        ).fetchall()
        bills = connection.execute(
            'SELECT "billTypeId", "periodMonth", "ratePerUnitSnapshot", COUNT(*),'
            ' SUM("paymentStat" = \'Paid\'), SUM("totalAmount") FROM "BillRecord"'
            ' GROUP BY "billTypeId", "periodMonth", "ratePerUnitSnapshot" ORDER BY "periodMonth"'
        ).fetchall()
    finally:
        connection.close()

    periods = defaultdict(list)
    for type_id, *row in bills:
        periods[type_id].append(row)

    suspects = 0
    for type_id, rt_id, name, current in types:
        rates = [float(current)] + [float(row[1]) for row in periods[type_id]]

        def verdict(rate: float) -> str | None:
            if not 0 < rate < 1000:
                return None
            # The same fee charged about 1000 times more at another time is strong evidence.
            return "KUAT" if any(200 <= other / rate <= 5000 for other in rates) else "PERIKSA"

        level = verdict(float(current))
        if level:
            suspects += 1
            print(f"{level}\tRT {rt_id}\t{name}\ttarif saat ini {current}\tmungkin {float(current) * 1000:.0f}")
        for period, rate, count, paid, total in periods[type_id]:
            level = verdict(float(rate))
            if level:
                suspects += 1
                print(f"{level}\tRT {rt_id}\t{name}\tperiode {period}\ttarif {rate}\tmungkin {float(rate) * 1000:.0f}"
                      f"\t{count} tagihan, {paid} lunas, total tercatat {total}")
    print(f"Diperiksa: {len(types)} jenis iuran, {len(bills)} kelompok tagihan. Perlu ditinjau: {suspects}. Tidak ada data yang diubah.")
    return 1 if suspects else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: audit-rates.py DATABASE")
    try:
        sys.exit(audit(Path(sys.argv[1])))
    except (OSError, sqlite3.Error) as error:
        print(error, file=sys.stderr)
        sys.exit(2)
