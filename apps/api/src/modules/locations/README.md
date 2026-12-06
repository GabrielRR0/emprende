# locations

Sedes ("donde estamos") y zonas de entrega ("donde entregamos") de cada sitio.

## Rutas

Dueno: `/api/sites/:siteId/locations/places` y `/zones` (CRUD). Publico: `POST /api/public/delivery/quote?host=`.

## Reglas

- **Topes del plan:** `locations` y `deliveryZones`, con el sitio bloqueado al crear.
- **Cobertura:** `zoneFor` (`@app/shared`, funcion pura con tests) usa distancia haversine contra centro + radio de cada
  zona activa; el borde cuenta como dentro y, si varias cubren el punto, gana la de menor costo (luego menor radio e id). El costo de envio lo calcula SIEMPRE el API: la zona que mande el navegador no cuenta.
- Un punto fuera de toda zona no permite la entrega a domicilio (solo retiro en sede).
