-- Estadisticas del super admin: conteos por ventana de fechas sin recorrer toda la tabla.
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");
