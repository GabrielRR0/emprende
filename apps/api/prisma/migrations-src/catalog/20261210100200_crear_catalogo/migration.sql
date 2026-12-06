-- CreateEnum
CREATE TYPE "CatalogItemKind" AS ENUM ('PRODUCT', 'SERVICE');

-- CreateEnum
CREATE TYPE "CatalogItemStatus" AS ENUM ('ACTIVE', 'HIDDEN');

-- CreateTable
CREATE TABLE "CatalogCategory" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CatalogCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogItem" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "kind" "CatalogItemKind" NOT NULL DEFAULT 'PRODUCT',
    "status" "CatalogItemStatus" NOT NULL DEFAULT 'ACTIVE',
    "slug" VARCHAR(60) NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "price" INTEGER,
    "compareAtPrice" INTEGER,
    "stock" INTEGER,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "categoryId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CatalogItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogVariant" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "price" INTEGER,
    "stock" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CatalogVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogItemImage" (
    "itemId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CatalogItemImage_pkey" PRIMARY KEY ("itemId","mediaId")
);

-- CreateIndex
CREATE INDEX "CatalogCategory_siteId_position_idx" ON "CatalogCategory"("siteId", "position");

-- CreateIndex
CREATE INDEX "CatalogItem_siteId_status_featured_idx" ON "CatalogItem"("siteId", "status", "featured");

-- CreateIndex
CREATE INDEX "CatalogItem_siteId_createdAt_idx" ON "CatalogItem"("siteId", "createdAt");

-- CreateIndex
CREATE INDEX "CatalogItem_categoryId_idx" ON "CatalogItem"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "CatalogItem_siteId_slug_key" ON "CatalogItem"("siteId", "slug");

-- CreateIndex
CREATE INDEX "CatalogVariant_itemId_position_idx" ON "CatalogVariant"("itemId", "position");

-- CreateIndex
CREATE INDEX "CatalogItemImage_mediaId_idx" ON "CatalogItemImage"("mediaId");

-- AddForeignKey
ALTER TABLE "CatalogCategory" ADD CONSTRAINT "CatalogCategory_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CatalogCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogVariant" ADD CONSTRAINT "CatalogVariant_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItemImage" ADD CONSTRAINT "CatalogItemImage_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItemImage" ADD CONSTRAINT "CatalogItemImage_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas que la base cumple aunque falle una validacion del API: nada de stock ni precios negativos
-- (el stock se descuenta al aceptar un pedido; con dos aceptaciones a la vez, la segunda falla aqui).
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_stock_check" CHECK ("stock" IS NULL OR "stock" >= 0);
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_price_check" CHECK (("price" IS NULL OR "price" >= 0) AND ("compareAtPrice" IS NULL OR "compareAtPrice" >= 0));
ALTER TABLE "CatalogVariant" ADD CONSTRAINT "CatalogVariant_stock_check" CHECK ("stock" IS NULL OR "stock" >= 0);
ALTER TABLE "CatalogVariant" ADD CONSTRAINT "CatalogVariant_price_check" CHECK ("price" IS NULL OR "price" >= 0);
