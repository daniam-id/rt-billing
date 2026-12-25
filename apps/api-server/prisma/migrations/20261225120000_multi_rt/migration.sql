PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;

CREATE TABLE "Rt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "whatsapp" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

INSERT INTO "Rt" ("id", "name", "createdAt", "updatedAt")
SELECT 'rt-pertama', 'RT Pertama', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "User") OR EXISTS (SELECT 1 FROM "Household") OR EXISTS (SELECT 1 FROM "BillType");

CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rtId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT,
    "fullName" TEXT,
    "role" TEXT NOT NULL DEFAULT 'admin',
    "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_User" (
    "id", "rtId", "username", "passwordHash", "fullName", "role",
    "sessionVersion", "createdAt", "updatedAt"
)
SELECT "id", (SELECT "id" FROM "Rt" LIMIT 1), "username", "passwordHash", "fullName", "role",
    0, "createdAt", "updatedAt"
FROM "User";

DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";

CREATE TABLE "new_Household" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rtId" TEXT NOT NULL,
    "houseNumber" TEXT NOT NULL,
    "headOfFamily" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Household_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_Household" (
    "id", "rtId", "houseNumber", "headOfFamily", "phone", "address",
    "status", "notes", "createdAt", "updatedAt"
)
SELECT "id", (SELECT "id" FROM "Rt" LIMIT 1), "houseNumber", "headOfFamily", "phone", "address",
    "status", "notes", "createdAt", "updatedAt"
FROM "Household";

DROP TABLE "Household";
ALTER TABLE "new_Household" RENAME TO "Household";

CREATE TABLE "new_BillType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rtId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chargeType" TEXT NOT NULL,
    "ratePerUnit" DECIMAL NOT NULL,
    "unit" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BillType_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_BillType" (
    "id", "rtId", "name", "chargeType", "ratePerUnit", "unit",
    "description", "isActive", "createdAt", "updatedAt"
)
SELECT "id", (SELECT "id" FROM "Rt" LIMIT 1), "name", "chargeType", "ratePerUnit", "unit",
    "description", "isActive", "createdAt", "updatedAt"
FROM "BillType";

DROP TABLE "BillType";
ALTER TABLE "new_BillType" RENAME TO "BillType";

CREATE TABLE "new_BillRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rtId" TEXT NOT NULL,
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
    CONSTRAINT "BillRecord_rtId_fkey" FOREIGN KEY ("rtId") REFERENCES "Rt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BillRecord_householdId_rtId_fkey" FOREIGN KEY ("householdId", "rtId") REFERENCES "Household" ("id", "rtId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BillRecord_billTypeId_rtId_fkey" FOREIGN KEY ("billTypeId", "rtId") REFERENCES "BillType" ("id", "rtId") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_BillRecord" (
    "id", "rtId", "householdId", "billTypeId", "periodMonth", "totalAmount",
    "ratePerUnitSnapshot", "chargeTypeSnapshot", "initialMeter", "finalMeter",
    "paymentStat", "paidAt", "notes", "createdAt", "updatedAt"
)
SELECT "id", (SELECT "id" FROM "Rt" LIMIT 1), "householdId", "billTypeId", "periodMonth", "totalAmount",
    "ratePerUnitSnapshot", "chargeTypeSnapshot", "initialMeter", "finalMeter",
    "paymentStat", "paidAt", "notes", "createdAt", "updatedAt"
FROM "BillRecord";

DROP TABLE "BillRecord";
ALTER TABLE "new_BillRecord" RENAME TO "BillRecord";

CREATE TABLE "PasswordToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "newEmail" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "Household_rtId_houseNumber_key" ON "Household"("rtId", "houseNumber");
CREATE UNIQUE INDEX "Household_id_rtId_key" ON "Household"("id", "rtId");
CREATE INDEX "Household_rtId_status_idx" ON "Household"("rtId", "status");
CREATE UNIQUE INDEX "BillType_rtId_name_key" ON "BillType"("rtId", "name");
CREATE UNIQUE INDEX "BillType_id_rtId_key" ON "BillType"("id", "rtId");
CREATE UNIQUE INDEX "BillRecord_householdId_billTypeId_periodMonth_key" ON "BillRecord"("householdId", "billTypeId", "periodMonth");
CREATE INDEX "BillRecord_rtId_periodMonth_idx" ON "BillRecord"("rtId", "periodMonth");
CREATE INDEX "BillRecord_householdId_periodMonth_paymentStat_idx" ON "BillRecord"("householdId", "periodMonth", "paymentStat");
CREATE INDEX "BillRecord_periodMonth_idx" ON "BillRecord"("periodMonth");
CREATE UNIQUE INDEX "PasswordToken_tokenHash_key" ON "PasswordToken"("tokenHash");
CREATE UNIQUE INDEX "PasswordToken_userId_purpose_key" ON "PasswordToken"("userId", "purpose");

COMMIT;
PRAGMA foreign_keys=ON;
