-- AlterTable
ALTER TABLE "institutes" ADD COLUMN     "ratingWeights" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "reportSessionThreshold" INTEGER NOT NULL DEFAULT 10;

-- Sessions per progress report stay within what the UI offers.
ALTER TABLE "institutes" ADD CONSTRAINT "institutes_report_threshold_check" CHECK ("reportSessionThreshold" BETWEEN 1 AND 50);
