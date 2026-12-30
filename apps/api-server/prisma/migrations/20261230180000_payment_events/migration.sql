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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentEvent_type_check" CHECK ("type" IN ('Paid', 'Voided')),
    CONSTRAINT "PaymentEvent_reason_check" CHECK ("type" <> 'Voided' OR length(trim(coalesce("reason", ''))) > 0),
    CONSTRAINT "PaymentEvent_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PaymentEvent_billRecordId_rtId_fkey" FOREIGN KEY ("billRecordId", "rtId") REFERENCES "BillRecord" ("id", "rtId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PaymentEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PaymentEvent_rtId_createdAt_idx" ON "PaymentEvent"("rtId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_billRecordId_idx" ON "PaymentEvent"("billRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "BillRecord_id_rtId_key" ON "BillRecord"("id", "rtId");

-- Payment history is append-only, whatever code or tool writes to the database.
CREATE TRIGGER "PaymentEvent_no_update" BEFORE UPDATE ON "PaymentEvent"
BEGIN
    SELECT RAISE(ABORT, 'PaymentEvent is append-only');
END;

CREATE TRIGGER "PaymentEvent_no_delete" BEFORE DELETE ON "PaymentEvent"
BEGIN
    SELECT RAISE(ABORT, 'PaymentEvent is append-only');
END;
