# admin-stats
Resumen del servicio para el super admin (`GET /api/<ADMIN_API_PREFIX>/stats/overview`, rol ADMIN con 2FA). Solo lectura: no lleva `@Audit`.

Muestra conteos y agregados de los clientes que usan el servicio:
- **Usuarios:** emprendedores (rol `MERCHANT`), activos y suspendidos, y registros por mes (últimos 6, en UTC, con 0 en los meses vacíos).
- **Sitios:** publicados, borrador y suspendidos (una suspensión del admin va aparte del estado: un sitio suspendido no cuenta como publicado ni como borrador), con tienda, por plantilla y por plan.
- **Catálogo:** productos totales y activos.
- **Pedidos:** total histórico y, en los últimos 30 días, cuántos hubo y por estado.
- **Ventas:** pedidos ya cobrados (`PAID`, `IN_DELIVERY`, `DELIVERED`) de los últimos 30 días, por moneda y en la unidad menor de cada una (las monedas no se suman entre sí).
- **Últimos sitios creados** y **sitios más activos** (por pedidos de la ventana).

Nunca devuelve correos, nombres de personas ni datos de compradores: solo conteos y nombres de sitio.

**Volumen:** `count` y `groupBy` con índices (`createdAt` de `User`, `Site` y `Order`, `planId`, `templateId`); lo que no es histórico queda acotado a la ventana, y las listas a 8 filas.

**Estructura:** `controllers/` (`private/admin`), `contracts/resources/`, `services/` y `utils/` (reglas puras de fechas, probadas sin base de datos). Cada carpeta tiene su README.
