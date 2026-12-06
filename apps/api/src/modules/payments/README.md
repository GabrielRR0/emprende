# payments

Reportes de pago de un pedido (sin pasarela): el comprador reporta y el emprendedor confirma o rechaza.

## Rutas

Publico: `POST /api/public/payments/:token?host=` (Turnstile, multipart con `file`).
Dueno: `GET /api/sites/:siteId/payments`, `POST /:reportId/confirm` y `/reject`.

## Reglas

- Un reporte solo se acepta con el pedido ACEPTADO y dentro del tope `PAYMENT_LIMITS.reportsPerOrder`.
- **Sin duplicados:** misma referencia y metodo en el mismo sitio. Se comprueba dentro de la transaccion con el pedido
  bloqueado y ademas hay un indice unico parcial; una carrera que llegue a la base (P2002) responde 409.
- Confirmar pasa el pedido a PAID; confirmar dos veces da 409. El monto debe ser > 0 (CHECK).
- El comprobante es una imagen PRIVATE de `media` (se abre con URL firmada; no cuenta en el espacio del plan).
