-- AlterTable
ALTER TABLE "therapy_goals" ADD COLUMN     "baselinePercent" INTEGER,
ADD COLUMN     "cueLevel" TEXT,
ADD COLUMN     "measurementMethod" TEXT,
ADD COLUMN     "targetPercent" INTEGER;

-- CreateTable
CREATE TABLE "session_goal_measures" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "goalId" TEXT NOT NULL,
    "trials" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "cueLevel" TEXT,
    "notes" TEXT,

    CONSTRAINT "session_goal_measures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "session_goal_measures_goalId_idx" ON "session_goal_measures"("goalId");

-- CreateIndex
CREATE UNIQUE INDEX "session_goal_measures_sessionId_goalId_key" ON "session_goal_measures"("sessionId", "goalId");

-- AddForeignKey
ALTER TABLE "session_goal_measures" ADD CONSTRAINT "session_goal_measures_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "therapy_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "session_goal_measures" ADD CONSTRAINT "session_goal_measures_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "therapy_goals"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Guard the numbers at the database level as well as in validation.
ALTER TABLE "session_goal_measures" ADD CONSTRAINT "session_goal_measures_counts_check" CHECK ("trials" > 0 AND "correct" >= 0 AND "correct" <= "trials");
ALTER TABLE "therapy_goals" ADD CONSTRAINT "therapy_goals_percent_check" CHECK (("baselinePercent" IS NULL OR "baselinePercent" BETWEEN 0 AND 100) AND ("targetPercent" IS NULL OR "targetPercent" BETWEEN 0 AND 100));
