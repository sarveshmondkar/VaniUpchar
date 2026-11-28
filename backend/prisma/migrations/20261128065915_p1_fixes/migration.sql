-- AlterTable
ALTER TABLE "cases" ADD COLUMN     "dischargeSummary" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- Emails are matched lowercased from now on; bring existing accounts in line.
UPDATE "users" SET "email" = lower(trim("email")) WHERE "email" <> lower(trim("email"));
