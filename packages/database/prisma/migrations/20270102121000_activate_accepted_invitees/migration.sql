-- Setting a password through an invitation never marked the account active.
UPDATE "users"
SET "status" = 'ACTIVE', "emailVerifiedAt" = COALESCE("emailVerifiedAt", now())
WHERE "status" = 'INVITED'
  AND EXISTS (
    SELECT 1 FROM "password_reset_tokens"
    WHERE "password_reset_tokens"."userId" = "users"."id" AND "usedAt" IS NOT NULL
  );
