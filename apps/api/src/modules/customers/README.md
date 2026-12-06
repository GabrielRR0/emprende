# customers

Clientes del emprendedor, armados solos a partir de pedidos y mensajes (no hay cuentas de comprador en la beta).

## Rutas

Dueno: `GET /api/sites/:siteId/customers` y `/:customerId`.

## Reglas

- `touch` hace upsert por `contactKey` (telefono o correo normalizado) dentro de la transaccion del pedido/mensaje:
  el mismo comprador no se duplica y un pedido nunca queda sin cliente.
- Cada sitio ve solo sus clientes.
