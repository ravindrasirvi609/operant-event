-- These columns were added to schema.prisma without a migration, so every
-- database built from migrations failed on any conference_settings query.
-- IF NOT EXISTS: databases that were synced with `db push` already have them.
ALTER TABLE "conference_settings"
ADD COLUMN IF NOT EXISTS "certificatetemplatefileid" TEXT,
ADD COLUMN IF NOT EXISTS "certificatetemplatemimetype" TEXT,
ADD COLUMN IF NOT EXISTS "certificatetemplatefieldpositions" JSONB,
ADD COLUMN IF NOT EXISTS "certificatetemplateupdatedat" TIMESTAMP(3);
