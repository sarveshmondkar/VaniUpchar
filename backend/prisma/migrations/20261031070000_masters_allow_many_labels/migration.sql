-- A system value may now have several labels (and be re-added after deactivation).
DROP INDEX "masters_instituteId_typeCode_systemValue_key";

-- CreateIndex
CREATE INDEX "masters_instituteId_typeCode_systemValue_idx" ON "masters"("instituteId", "typeCode", "systemValue");