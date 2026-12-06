-- CreateEnum
CREATE TYPE "PaymentReportStatus" AS ENUM ('SUBMITTED', 'CONFIRMED', 'REJECTED');

-- CreateTable
CREATE TABLE "PaymentMethodType" (
    "code" VARCHAR(40) NOT NULL,
    "name" JSONB NOT NULL,
    "fields" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethodType_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "typeCode" VARCHAR(40) NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "data" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentReport" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "methodId" TEXT,
    "methodRef" VARCHAR(40) NOT NULL,
    "methodLabel" VARCHAR(60) NOT NULL,
    "reference" VARCHAR(80) NOT NULL,
    "referenceKey" VARCHAR(80) NOT NULL,
    "amount" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "proofMediaId" TEXT,
    "status" "PaymentReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "rejectionReason" VARCHAR(300),
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentMethod_siteId_active_idx" ON "PaymentMethod"("siteId", "active");

-- CreateIndex
CREATE INDEX "PaymentReport_orderId_idx" ON "PaymentReport"("orderId");

-- CreateIndex
CREATE INDEX "PaymentReport_siteId_status_createdAt_idx" ON "PaymentReport"("siteId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentReport_methodId_idx" ON "PaymentReport"("methodId");

-- CreateIndex
CREATE INDEX "PaymentReport_proofMediaId_idx" ON "PaymentReport"("proofMediaId");

-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_typeCode_fkey" FOREIGN KEY ("typeCode") REFERENCES "PaymentMethodType"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReport" ADD CONSTRAINT "PaymentReport_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReport" ADD CONSTRAINT "PaymentReport_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReport" ADD CONSTRAINT "PaymentReport_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentReport" ADD CONSTRAINT "PaymentReport_proofMediaId_fkey" FOREIGN KEY ("proofMediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Una referencia de pago no se repite con el mismo metodo en un sitio. Los reportes rechazados no cuentan (el comprador
-- puede corregir y volver a enviar). Es la ultima defensa: el API ademas lo revisa con el pedido bloqueado.
CREATE UNIQUE INDEX "PaymentReport_site_method_reference_key" ON "PaymentReport"("siteId", "methodRef", "referenceKey") WHERE "status" <> 'REJECTED';
ALTER TABLE "PaymentReport" ADD CONSTRAINT "PaymentReport_amount_check" CHECK ("amount" > 0);

-- Tipos de metodo de cobro iniciales (el admin los edita despues). No pisa cambios del admin al volver a correr.
INSERT INTO "PaymentMethodType" ("code", "name", "fields", "active", "position", "updatedAt") VALUES
  ('bank_transfer', '{"es": "Transferencia bancaria", "en": "Bank transfer"}'::jsonb, '[{"key": "bank", "label": {"es": "Banco", "en": "Bank"}, "type": "text", "max": 80, "required": true}, {"key": "accountType", "label": {"es": "Tipo de cuenta", "en": "Account type"}, "type": "text", "max": 40, "required": true}, {"key": "accountNumber", "label": {"es": "Número de cuenta", "en": "Account number"}, "type": "text", "max": 40, "required": true}, {"key": "holder", "label": {"es": "Titular", "en": "Account holder"}, "type": "text", "max": 80, "required": true}, {"key": "document", "label": {"es": "RUT o documento del titular", "en": "Holder ID"}, "type": "text", "max": 30, "required": true}, {"key": "email", "label": {"es": "Correo para el aviso", "en": "Notification email"}, "type": "email", "max": 160, "required": false}]'::jsonb, true, 0, CURRENT_TIMESTAMP),
  ('mobile_payment', '{"es": "Pago móvil", "en": "Mobile payment"}'::jsonb, '[{"key": "bank", "label": {"es": "Banco", "en": "Bank"}, "type": "text", "max": 80, "required": true}, {"key": "phone", "label": {"es": "Teléfono", "en": "Phone"}, "type": "phone", "max": 30, "required": true}, {"key": "document", "label": {"es": "Documento del titular", "en": "Holder ID"}, "type": "text", "max": 30, "required": true}]'::jsonb, true, 10, CURRENT_TIMESTAMP),
  ('zelle', '{"es": "Zelle", "en": "Zelle"}'::jsonb, '[{"key": "holder", "label": {"es": "Titular", "en": "Account holder"}, "type": "text", "max": 80, "required": true}, {"key": "email", "label": {"es": "Correo o teléfono de Zelle", "en": "Zelle email or phone"}, "type": "text", "max": 160, "required": true}]'::jsonb, true, 20, CURRENT_TIMESTAMP),
  ('paypal', '{"es": "PayPal", "en": "PayPal"}'::jsonb, '[{"key": "email", "label": {"es": "Correo de PayPal", "en": "PayPal email"}, "type": "email", "max": 160, "required": true}]'::jsonb, true, 30, CURRENT_TIMESTAMP),
  ('cash', '{"es": "Efectivo al recibir", "en": "Cash on delivery"}'::jsonb, '[{"key": "instructions", "label": {"es": "Indicaciones", "en": "Instructions"}, "type": "text", "max": 300, "required": false}]'::jsonb, true, 40, CURRENT_TIMESTAMP),
  ('other', '{"es": "Otro", "en": "Other"}'::jsonb, '[{"key": "instructions", "label": {"es": "Cómo pagar", "en": "How to pay"}, "type": "text", "max": 300, "required": true}]'::jsonb, true, 50, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
