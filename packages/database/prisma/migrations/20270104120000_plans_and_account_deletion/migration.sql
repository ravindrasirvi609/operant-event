CREATE TYPE "OrganizationPlan" AS ENUM ('FREE', 'STARTER', 'PRO');

-- Organizations from before there were plans keep working without limits.
ALTER TABLE "organizations"
ADD COLUMN "plan" "OrganizationPlan" NOT NULL DEFAULT 'PRO',
ADD COLUMN "planExpiresAt" TIMESTAMP(3),
ADD COLUMN "maxActiveEvents" INTEGER,
ADD COLUMN "maxRegistrationsPerEvent" INTEGER,
ADD COLUMN "maxMembers" INTEGER;

ALTER TABLE "organizations" ALTER COLUMN "plan" SET DEFAULT 'FREE';

ALTER TABLE "users"
ADD COLUMN "deletionRequestedAt" TIMESTAMP(3),
ADD COLUMN "deletedAt" TIMESTAMP(3);
