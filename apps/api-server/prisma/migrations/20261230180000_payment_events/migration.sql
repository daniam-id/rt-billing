-- CreateTable
CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rtId" TEXT NOT NULL,
    "billRecordId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "statusBefore" TEXT NOT NULL,
    "statusAfter" TEXT NOT NULL,
    "paidAt" DATETIME,
    "reason" TEXT,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "periodMonth" TEXT NOT NULL,
    "houseNumber" TEXT NOT NULL,
    "headOfFamily" TEXT NOT NULL,
    "billTypeName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentEvent_type_check" CHECK ("type" IN ('Paid', 'Voided')),
    CONSTRAINT "PaymentEvent_reason_check" CHECK ("type" <> 'Voided' OR length(trim(coalesce("reason", ''))) > 0),
    CONSTRAINT "PaymentEvent_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PaymentEvent_billRecordId_rtId_fkey" FOREIGN KEY ("billRecordId", "rtId") REFERENCES "BillRecord" ("id", "rtId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PaymentEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PaymentEvent_rtId_periodMonth_createdAt_idx" ON "PaymentEvent"("rtId", "periodMonth", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_billRecordId_idx" ON "PaymentEvent"("billRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "BillRecord_id_rtId_key" ON "BillRecord"("id", "rtId");

-- Payment history is append-only for every ordinary write. Only someone who can change the schema can lift this.
-- The insert guard stops INSERT OR REPLACE, which skips delete triggers.
CREATE TRIGGER "PaymentEvent_no_replace" BEFORE INSERT ON "PaymentEvent"
WHEN EXISTS (SELECT 1 FROM "PaymentEvent" WHERE "id" = NEW."id" OR "rowid" = NEW."rowid")
BEGIN
    SELECT RAISE(ABORT, 'PaymentEvent is append-only');
END;

CREATE TRIGGER "PaymentEvent_no_update" BEFORE UPDATE ON "PaymentEvent"
BEGIN
    SELECT RAISE(ABORT, 'PaymentEvent is append-only');
END;

CREATE TRIGGER "PaymentEvent_no_delete" BEFORE DELETE ON "PaymentEvent"
BEGIN
    SELECT RAISE(ABORT, 'PaymentEvent is append-only');
END;
