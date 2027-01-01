-- CreateTable
CREATE TABLE "membership_role_scopes" (
    "id" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "conferenceId" TEXT NOT NULL,
    "trackId" TEXT,

    CONSTRAINT "membership_role_scopes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "membership_role_scopes_membershipId_roleId_idx" ON "membership_role_scopes"("membershipId", "roleId");

-- CreateIndex
CREATE INDEX "membership_role_scopes_conferenceId_idx" ON "membership_role_scopes"("conferenceId");

-- CreateIndex
CREATE INDEX "membership_role_scopes_trackId_idx" ON "membership_role_scopes"("trackId");

-- AddForeignKey
ALTER TABLE "membership_role_scopes" ADD CONSTRAINT "membership_role_scopes_membershipId_roleId_fkey" FOREIGN KEY ("membershipId", "roleId") REFERENCES "membership_roles"("membershipId", "roleId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_role_scopes" ADD CONSTRAINT "membership_role_scopes_conferenceId_fkey" FOREIGN KEY ("conferenceId") REFERENCES "conferences"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_role_scopes" ADD CONSTRAINT "membership_role_scopes_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "conference_tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
