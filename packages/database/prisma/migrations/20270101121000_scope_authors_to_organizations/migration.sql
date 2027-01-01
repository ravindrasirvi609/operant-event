-- Author rows used to be shared by email across every organization. Give each
-- abstract its own copy, then record which organization each copy belongs to.
ALTER TABLE "authors" ADD COLUMN "organizationId" TEXT;

CREATE TEMPORARY TABLE "author_split" AS
SELECT
  "id" AS "linkId",
  "authorId" AS "oldAuthorId",
  'split_' || md5("id" || "authorId") AS "newAuthorId"
FROM (
  SELECT "id", "authorId", row_number() OVER (PARTITION BY "authorId" ORDER BY "id") AS "position"
  FROM "abstract_authors"
) AS "links"
WHERE "position" > 1;

INSERT INTO "authors" (
  "id", "firstName", "lastName", "email", "mobile", "designation",
  "institution", "department", "city", "country", "createdAt"
)
SELECT
  "author_split"."newAuthorId", "firstName", "lastName", "email", "mobile", "designation",
  "institution", "department", "city", "country", "createdAt"
FROM "author_split"
JOIN "authors" ON "authors"."id" = "author_split"."oldAuthorId";

UPDATE "abstract_authors"
SET "authorId" = "author_split"."newAuthorId"
FROM "author_split"
WHERE "abstract_authors"."id" = "author_split"."linkId";

DROP TABLE "author_split";

-- Imported authors that were never linked to an abstract keep NULL: nothing
-- recorded which organization imported them.
UPDATE "authors"
SET "organizationId" = "conferences"."organizationId"
FROM "abstract_authors"
JOIN "abstracts" ON "abstracts"."id" = "abstract_authors"."abstractId"
JOIN "conferences" ON "conferences"."id" = "abstracts"."conferenceId"
WHERE "abstract_authors"."authorId" = "authors"."id";

CREATE INDEX "authors_organizationId_email_idx" ON "authors"("organizationId", "email");

ALTER TABLE "authors" ADD CONSTRAINT "authors_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
