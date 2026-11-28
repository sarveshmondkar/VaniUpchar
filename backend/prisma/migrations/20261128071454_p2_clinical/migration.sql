-- AlterTable
ALTER TABLE "appointments" ADD COLUMN     "arrivedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "consentGivenBy" TEXT,
ADD COLUMN     "consentRecordedAt" TIMESTAMP(3),
ADD COLUMN     "developmentalHistory" TEXT,
ADD COLUMN     "hearingStatus" TEXT,
ADD COLUMN     "medicalHistory" TEXT,
ADD COLUMN     "precautions" TEXT;

-- CreateTable
CREATE TABLE "case_assessments" (
    "id" TEXT NOT NULL,
    "instituteId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "assessedById" TEXT NOT NULL,
    "assessedAt" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'INITIAL',
    "caseHistory" TEXT,
    "oralMotor" TEXT,
    "hearingScreen" TEXT,
    "tests" JSONB NOT NULL DEFAULT '[]',
    "impressions" TEXT NOT NULL,
    "recommendations" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "case_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_assessments_caseId_idx" ON "case_assessments"("caseId");

-- AddForeignKey
ALTER TABLE "case_assessments" ADD CONSTRAINT "case_assessments_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "institutes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "case_assessments" ADD CONSTRAINT "case_assessments_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "case_assessments" ADD CONSTRAINT "case_assessments_assessedById_fkey" FOREIGN KEY ("assessedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Assessment values the app offers.
ALTER TABLE "case_assessments" ADD CONSTRAINT "case_assessments_kind_check" CHECK ("kind" IN ('INITIAL', 'REASSESSMENT'));
ALTER TABLE "case_assessments" ADD CONSTRAINT "case_assessments_hearing_check" CHECK ("hearingScreen" IS NULL OR "hearingScreen" IN ('PASS', 'REFER', 'NOT_DONE'));

-- A therapist can't have two booked (SCHEDULED) visits that overlap in time, even when two bookings race.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_no_overlap"
  EXCLUDE USING gist (
    "therapistId" WITH =,
    tsrange("scheduledAt", "scheduledAt" + "durationMinutes" * interval '1 minute') WITH &&
  ) WHERE ("status" = 'SCHEDULED');
