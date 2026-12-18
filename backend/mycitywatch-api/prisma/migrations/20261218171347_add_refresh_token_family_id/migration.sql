
-- Add the session-family identifier temporarily as nullable.
ALTER TABLE "RefreshToken"
ADD COLUMN "familyId" UUID;

-- Give existing records family IDs and revoke all active sessions.
UPDATE "RefreshToken"
SET
    "familyId" = gen_random_uuid(),
    "revokedAt" = COALESCE("revokedAt", CURRENT_TIMESTAMP)
WHERE "familyId" IS NULL;

-- Require every refresh token to belong to a family.
ALTER TABLE "RefreshToken"
ALTER COLUMN "familyId" SET NOT NULL;

-- Index family IDs for efficient session-level revocation.
CREATE INDEX "RefreshToken_familyId_idx"
ON "RefreshToken"("familyId");
