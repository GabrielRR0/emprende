# media

Imagenes de cada sitio: fotos de secciones y productos (PUBLIC) y comprobantes de pago (PRIVATE).

## Rutas

| Metodo | Ruta | Quien | Que hace |
|---|---|---|---|
| GET | `/api/sites/:siteId/media?after=` | dueno | imagenes publicas, por cursor, con el espacio usado y el tope del plan |
| POST | `/api/sites/:siteId/media` | dueno | sube una imagen (campo `file`, multipart) |
| DELETE | `/api/sites/:siteId/media/:mediaId` | dueno | borra si nada la usa (409 `MEDIA_IN_USE`) |

## Reglas

- **Seguridad del archivo:** se revisan los bytes magicos (`common/files`), pasa por `ThreatModelService.inspectFiles`
  y sharp la decodifica y la vuelve a codificar (sin EXIF ni payloads). SVG y GIF se rechazan.
- **Nombres:** cada imagen es `media/<id>/<variante>.webp`; jamas se usa el nombre que mando el usuario.
  - PUBLIC: `thumb` (300x200), `medium` (hasta 800x600) y `hd` (hasta 1920x1440) en el bucket publico.
  - PRIVATE: solo `hd` en el bucket privado; el panel la abre con una URL firmada de 5 minutos.
- **Espacio del plan (`limits.storageMb`):** se cuenta con la MISMA transaccion que crea la fila, con el sitio
  bloqueado (`PlanLimitsService.assertCanAdd`). Solo cuentan las PUBLIC: los comprobantes los sube el comprador y
  estan topados por pedido (`PAYMENT_LIMITS.reportsPerOrder`).
- **Orden de la subida:** procesar (fuera de la transaccion) -> subir archivos -> transaccion (tope + fila). Si algo
  falla despues de subir, se borran los archivos: no quedan huerfanos.
- **Borrar:** con el sitio bloqueado (igual que guardar una seccion o un producto), solo si ningun producto ni seccion
  la usa. La fila se borra en la transaccion; los archivos despues (si el almacenamiento falla, se registra).
- **Imagenes ajenas:** `MediaService.assertSiteImages(tx, siteId, ids)` es la unica comprobacion de que unas imagenes
  son PUBLIC y del sitio; la usan el catalogo y el contenido de las secciones.
