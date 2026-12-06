# payment-methods

Metodos de cobro del emprendedor (transferencia, pago movil, Zelle, PayPal, efectivo...) y el catalogo de tipos.

## Rutas

Dueno: `/api/sites/:siteId/payment-methods` (CRUD y `GET /types`). Admin: `/payment-method-types` (tipos y sus campos).

## Reglas

- Los datos de cobro se **cifran** (`FieldCipher`, contexto = id de la fila: copiar un valor a otra fila no lo descifra).
- **Nunca** salen en la pagina publica ni en el API publico: solo se muestran en `/pedido/<token>` cuando el pedido esta
  ACEPTADO.
- Cada tipo define sus campos y se valida contra ellos (`paymentDataProblems` de `@app/shared`).
- El admin edita el catalogo de tipos con `AuditService.logStrict`: si el registro falla, el cambio se deshace.
