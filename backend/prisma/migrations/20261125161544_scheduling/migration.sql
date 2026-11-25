-- AlterTable
ALTER TABLE "appointments" ADD COLUMN     "seriesId" TEXT;

-- CreateTable
CREATE TABLE "working_hours" (
    "id" TEXT NOT NULL,
    "instituteId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,

    CONSTRAINT "working_hours_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "working_hours_userId_idx" ON "working_hours"("userId");

-- CreateIndex
CREATE INDEX "appointments_seriesId_idx" ON "appointments"("seriesId");

-- AddForeignKey
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "institutes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Slots must be a real, non-empty span inside one day.
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_span_check" CHECK ("weekday" BETWEEN 0 AND 6 AND "startMinute" >= 0 AND "endMinute" <= 1440 AND "startMinute" < "endMinute");
