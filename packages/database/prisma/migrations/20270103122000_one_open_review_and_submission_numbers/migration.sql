-- A reviewer could be asked twice about the same abstract. The oldest open
-- request stays; a request that was answered keeps its review.
UPDATE "review_assignments"
SET "status" = 'CANCELLED'
WHERE "id" IN (
  SELECT "id" FROM (
    SELECT "id", row_number() OVER (
      PARTITION BY "abstractId", "reviewerId" ORDER BY "assignedAt", "id"
    ) AS "position"
    FROM "review_assignments"
    WHERE "status" IN ('PENDING', 'IN_PROGRESS', 'OVERDUE')
  ) AS "open"
  WHERE "position" > 1
);

CREATE UNIQUE INDEX "review_assignments_one_open_per_reviewer"
ON "review_assignments" ("abstractId", "reviewerId")
WHERE "status" IN ('PENDING', 'IN_PROGRESS', 'OVERDUE');

-- Submission numbers are counted like all others; existing ones stay.
INSERT INTO "number_sequences" ("scopeId", "prefix", "lastValue")
SELECT "conferenceId", 'A', max(substring("submissionNumber" FROM '^A-([0-9]{1,9})$')::INTEGER)
FROM "abstracts"
WHERE "submissionNumber" ~ '^A-[0-9]{1,9}$'
GROUP BY "conferenceId"
ON CONFLICT ("scopeId", "prefix") DO NOTHING;
