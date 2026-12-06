# orders

Pedidos como invitado, con seguimiento por enlace secreto y la maquina de estados del emprendedor.

## Rutas

Publico: `POST /api/public/orders?host=` (Turnstile), `GET /:token`, `POST /:token/cancel`.
Dueno: `/api/sites/:siteId/orders` (listar, ver, `accept`, `reject`, `cancel`, `ship`, `deliver`).

## Reglas

- **El API recalcula todo:** precios, subtotal y costo de envio (zona por haversine); lo que mande el navegador no cuenta.
  La base lo exige: CHECK `total = subtotal + deliveryFee`.
- **Estados:** unica fuente `nextOrderStatus` (PENDING -> ACCEPTED -> PAID -> IN_DELIVERY -> DELIVERED; rechazar/cancelar).
- **Stock:** al aceptar se descuenta con UPDATE condicional y filas bloqueadas en orden de id (409 `OUT_OF_STOCK` con la
  linea); al cancelar se devuelve.
- **Token:** base64url de 32 bytes, se muestra UNA vez; en la base solo queda su sha256. Un token ajeno o inventado da 404.
- Los metodos de cobro (`payment-methods`) salen solo con el pedido aceptado.
- Aviso por correo al emprendedor (con el texto escapado).
