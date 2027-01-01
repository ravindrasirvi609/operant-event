-- Registration, order, certificate and invoice numbers used to be unique
-- across the whole platform, so organizations ran into each other's numbers.
CREATE TABLE "number_sequences" (
  "scopeId" TEXT NOT NULL,
  "prefix" TEXT NOT NULL,
  "lastValue" INTEGER NOT NULL,

  CONSTRAINT "number_sequences_pkey" PRIMARY KEY ("scopeId", "prefix")
);

ALTER TABLE "invoices" ADD COLUMN "organizationId" TEXT;

UPDATE "invoices"
SET "organizationId" = "conferences"."organizationId"
FROM "orders"
JOIN "conferences" ON "conferences"."id" = "orders"."conferenceId"
WHERE "orders"."id" = "invoices"."orderId";

ALTER TABLE "invoices" ALTER COLUMN "organizationId" SET NOT NULL;

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing numbers stay as they are; counting continues after the highest one.

INSERT INTO "number_sequences" ("scopeId", "prefix", "lastValue")
SELECT "conferenceId", 'REG', max(substring("registrationNumber" FROM '^REG-([0-9]{1,9})$')::INTEGER)
FROM "registrations"
WHERE "registrationNumber" ~ '^REG-[0-9]{1,9}$'
GROUP BY "conferenceId";

INSERT INTO "number_sequences" ("scopeId", "prefix", "lastValue")
SELECT "conferenceId", 'ORD', max(substring("orderNumber" FROM '^ORD-([0-9]{1,9})$')::INTEGER)
FROM "orders"
WHERE "orderNumber" ~ '^ORD-[0-9]{1,9}$'
GROUP BY "conferenceId";

INSERT INTO "number_sequences" ("scopeId", "prefix", "lastValue")
SELECT "conferenceId", 'CERT', max(substring("certificateNumber" FROM '^CERT-([0-9]{1,9})$')::INTEGER)
FROM "certificates"
WHERE "certificateNumber" ~ '^CERT-[0-9]{1,9}$'
GROUP BY "conferenceId";

INSERT INTO "number_sequences" ("scopeId", "prefix", "lastValue")
SELECT "organizationId", 'INV', max(substring("invoiceNumber" FROM '^INV-([0-9]{1,9})$')::INTEGER)
FROM "invoices"
WHERE "invoiceNumber" ~ '^INV-[0-9]{1,9}$'
GROUP BY "organizationId";

DROP INDEX "registrations_registrationNumber_key";
CREATE UNIQUE INDEX "registrations_conferenceId_registrationNumber_key" ON "registrations"("conferenceId", "registrationNumber");

DROP INDEX "orders_orderNumber_key";
CREATE UNIQUE INDEX "orders_conferenceId_orderNumber_key" ON "orders"("conferenceId", "orderNumber");

DROP INDEX "certificates_certificateNumber_key";
CREATE UNIQUE INDEX "certificates_conferenceId_certificateNumber_key" ON "certificates"("conferenceId", "certificateNumber");

DROP INDEX "invoices_invoiceNumber_key";
CREATE UNIQUE INDEX "invoices_organizationId_invoiceNumber_key" ON "invoices"("organizationId", "invoiceNumber");
