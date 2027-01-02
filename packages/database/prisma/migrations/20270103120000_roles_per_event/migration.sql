-- CreateTable
CREATE TABLE "reviewer_conferences" (
    "reviewerId" TEXT NOT NULL,
    "conferenceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviewer_conferences_pkey" PRIMARY KEY ("reviewerId","conferenceId")
);

-- CreateIndex
CREATE INDEX "reviewer_conferences_conferenceId_idx" ON "reviewer_conferences"("conferenceId");

-- AddForeignKey
ALTER TABLE "reviewer_conferences" ADD CONSTRAINT "reviewer_conferences_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "reviewers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviewer_conferences" ADD CONSTRAINT "reviewer_conferences_conferenceId_fkey" FOREIGN KEY ("conferenceId") REFERENCES "conferences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "speakers" ADD COLUMN "email" TEXT;

-- CreateIndex
CREATE INDEX "speakers_userId_idx" ON "speakers"("userId");

-- CreateIndex
CREATE INDEX "speakers_email_idx" ON "speakers"("email");

-- Until now a reviewer could be given abstracts of every event of their
-- organization. Keep that for the events still running, and for any event they
-- already have an abstract of. Organizers can then remove whoever does not belong.
INSERT INTO "reviewer_conferences" ("reviewerId", "conferenceId")
SELECT r."id", c."id"
FROM "reviewers" r
JOIN "conferences" c ON c."organizationId" = r."organizationId"
WHERE c."status" NOT IN ('COMPLETED', 'ARCHIVED')
   OR EXISTS (
     SELECT 1 FROM "review_assignments" a
     WHERE a."reviewerId" = r."id" AND a."conferenceId" = c."id"
   );

-- The built-in Volunteer role. Deploying does not run the seed, so it is added
-- here the way seed-system-roles.ts would.
INSERT INTO "permissions" ("id", "module", "action")
VALUES (gen_random_uuid()::text, 'conference', 'read'), (gen_random_uuid()::text, 'checkin', 'manage')
ON CONFLICT ("module", "action") DO NOTHING;

INSERT INTO "roles" ("id", "organizationId", "name", "description", "isSystem")
SELECT gen_random_uuid()::text, NULL, 'Volunteer', 'Check-in at the door. Cannot open the list of registrants.', true
WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "organizationId" IS NULL AND "name" = 'Volunteer');

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON (p."module", p."action") IN (('conference', 'read'), ('checkin', 'manage'))
WHERE r."organizationId" IS NULL AND r."name" = 'Volunteer'
ON CONFLICT DO NOTHING;
