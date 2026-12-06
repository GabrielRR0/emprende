-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" JSONB NOT NULL,
    "limits" JSONB NOT NULL,
    "prices" JSONB NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "rank" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Plan_code_key" ON "Plan"("code");

-- CreateIndex
CREATE INDEX "Plan_rank_idx" ON "Plan"("rank");


-- Planes iniciales (el admin los edita despues sin deploy). Precios en centavos; durante la beta no se cobra.
-- Gratis: 20 productos o servicios (pedido del negocio), 1 sitio, solo subdominio y con el mini "hecho con".
INSERT INTO "Plan" ("id", "code", "name", "limits", "prices", "currency", "isDefault", "active", "rank", "updatedAt") VALUES
  (gen_random_uuid()::text, 'free', '{"es":"Gratis","en":"Free"}',
   '{"sites":1,"pages":5,"items":20,"storageMb":100,"locations":1,"deliveryZones":1,"customDomain":false,"hideBadge":false}',
   '{"monthly":null,"semiannual":null,"yearly":null}', 'USD', true, true, 0, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'basico', '{"es":"Básico","en":"Basic"}',
   '{"sites":1,"pages":10,"items":200,"storageMb":1000,"locations":3,"deliveryZones":5,"customDomain":true,"hideBadge":true}',
   '{"monthly":500,"semiannual":2700,"yearly":4800}', 'USD', false, true, 10, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'pro', '{"es":"Pro","en":"Pro"}',
   '{"sites":3,"pages":null,"items":null,"storageMb":5000,"locations":null,"deliveryZones":null,"customDomain":true,"hideBadge":true}',
   '{"monthly":1200,"semiannual":6500,"yearly":11500}', 'USD', false, true, 20, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
