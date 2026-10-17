-- CreateTable
CREATE TABLE "masters" (
    "id" TEXT NOT NULL,
    "instituteId" TEXT NOT NULL,
    "typeCode" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "systemValue" TEXT NOT NULL,
    "color" TEXT DEFAULT '#d18f24',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "masters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_templates" (
    "id" TEXT NOT NULL,
    "instituteId" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "description" TEXT,
    "sections" JSONB NOT NULL,
    "defaultSections" JSONB,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "masters_instituteId_typeCode_idx" ON "masters"("instituteId", "typeCode");

-- CreateIndex
CREATE INDEX "masters_instituteId_isActive_idx" ON "masters"("instituteId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "masters_instituteId_typeCode_systemValue_key" ON "masters"("instituteId", "typeCode", "systemValue");

-- CreateIndex
CREATE INDEX "report_templates_instituteId_reportType_idx" ON "report_templates"("instituteId", "reportType");

-- CreateIndex
CREATE INDEX "report_templates_instituteId_isActive_idx" ON "report_templates"("instituteId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "report_templates_instituteId_code_key" ON "report_templates"("instituteId", "code");

-- AddForeignKey
ALTER TABLE "masters" ADD CONSTRAINT "masters_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "institutes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "masters" ADD CONSTRAINT "masters_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "report_templates" ADD CONSTRAINT "report_templates_instituteId_fkey" FOREIGN KEY ("instituteId") REFERENCES "institutes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "report_templates" ADD CONSTRAINT "report_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
