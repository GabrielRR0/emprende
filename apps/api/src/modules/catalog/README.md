# catalog

Productos y servicios de cada sitio, con categorias y variantes. El emprendedor los administra; el publico los ve ya filtrados.

## Rutas

Dueno (`/api/sites/:siteId/catalog/...`): `items` (listar, ver, crear, `bulk`, editar, borrar) y `categories`.
Publico (`/api/public/catalog`, solo cliente `sites`): `GET /` paginado y `GET /items/:slug`, siempre por `?host=`.

## Reglas

- **Tope `items` del plan:** una sola puerta (`ItemWriteService.createMany`) la usan el alta individual y la carga masiva;
  cuenta con el sitio bloqueado (`PlanLimitsService.assertCanAdd`), asi dos altas simultaneas no pasan el tope.
- **Precios** en unidades menores (enteros, CHECK >= 0 en la base); `null` = "consultar".
- **Imagenes:** solo ids de `media` PUBLIC del mismo sitio (`MediaService.assertSiteImages`).
- **Al bajar de plan** no se borra nada: el publico ve los primeros N por (`createdAt`, `id`) (`utils/` de visibilidad).
- **Paginas fuera de rango** llegan vacias con `pageCount`, para que el front vuelva a la ultima.
- El publico nunca recibe costos internos ni items ocultos; el sitio sale del host, no de un id del navegador.
