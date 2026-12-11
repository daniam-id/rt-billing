PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;

CREATE TABLE "new_BillRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "householdId" TEXT NOT NULL,
    "billTypeId" TEXT NOT NULL,
    "periodMonth" TEXT NOT NULL,
    "totalAmount" DECIMAL NOT NULL DEFAULT 0,
    "ratePerUnitSnapshot" DECIMAL NOT NULL,
    "chargeTypeSnapshot" TEXT NOT NULL,
    "initialMeter" INTEGER,
    "finalMeter" INTEGER,
    "paymentStat" TEXT NOT NULL DEFAULT 'Pending',
    "paidAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BillRecord_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BillRecord_billTypeId_fkey" FOREIGN KEY ("billTypeId") REFERENCES "BillType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Legacy tariff provenance is unavailable. Copy the currently configured tariff;
-- preserve every pre-existing ledger value, including totalAmount and paidAt.
INSERT INTO "new_BillRecord" (
    "id", "householdId", "billTypeId", "periodMonth", "totalAmount",
    "ratePerUnitSnapshot", "chargeTypeSnapshot", "initialMeter", "finalMeter",
    "paymentStat", "paidAt", "notes", "createdAt", "updatedAt"
)
SELECT r."id", r."householdId", r."billTypeId", r."periodMonth", r."totalAmount",
    (SELECT t."ratePerUnit" FROM "BillType" t WHERE t."id" = r."billTypeId"),
    (SELECT t."chargeType" FROM "BillType" t WHERE t."id" = r."billTypeId"),
    r."initialMeter", r."finalMeter", r."paymentStat", r."paidAt", r."notes", r."createdAt", r."updatedAt"
FROM "BillRecord" r;

DROP TABLE "BillRecord";
ALTER TABLE "new_BillRecord" RENAME TO "BillRecord";
CREATE UNIQUE INDEX "BillRecord_householdId_billTypeId_periodMonth_key" ON "BillRecord"("householdId", "billTypeId", "periodMonth");
CREATE INDEX "BillRecord_householdId_periodMonth_paymentStat_idx" ON "BillRecord"("householdId", "periodMonth", "paymentStat");
CREATE INDEX "BillRecord_periodMonth_idx" ON "BillRecord"("periodMonth");

COMMIT;
PRAGMA foreign_keys=ON;
