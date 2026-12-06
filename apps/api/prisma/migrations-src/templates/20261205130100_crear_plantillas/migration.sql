-- CreateTable
CREATE TABLE "Template" (
    "id" VARCHAR(60) NOT NULL,
    "category" VARCHAR(20) NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "minPlan" VARCHAR(40),
    "pages" JSONB NOT NULL,
    "manifestHash" VARCHAR(64) NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "syncedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Template_category_kind_idx" ON "Template"("category", "kind");

