-- AlterTable
ALTER TABLE "Site" ADD COLUMN     "currency" VARCHAR(3) NOT NULL DEFAULT 'CLP',
ADD COLUMN     "storeTemplateId" VARCHAR(60);

-- CreateIndex
CREATE INDEX "Site_storeTemplateId_idx" ON "Site"("storeTemplateId");

-- AddForeignKey
ALTER TABLE "Site" ADD CONSTRAINT "Site_storeTemplateId_fkey" FOREIGN KEY ("storeTemplateId") REFERENCES "Template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
