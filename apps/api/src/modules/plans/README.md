# plans
Planes de la plataforma (gratis, básico, pro), sus **límites** y **precios**. El admin los edita **sin deploy**.

- **Límites:** catálogo cerrado `PLAN_LIMIT_KEYS` de `@app/shared` (`sites`, `pages`, `items`, `storageMb`, `locations`, `deliveryZones`, `customDomain`, `hideBadge`). Un conteo es entero ≥ 0 o `null` (ilimitado). Al guardar se exigen **todas** las claves y ninguna otra; la validación es la misma función que usará el panel (`validatePlanLimits`).
- **Plan gratis inicial:** 1 sitio, 5 páginas, **20 productos o servicios**, 100 MB, 1 sede, 1 zona, sin dominio propio y con el mini «hecho con». Los planes iniciales se insertan en la migración `plans/20261205130000_crear_planes` (existen también en producción).
- **Beta:** el ajuste `billing.enabled` (módulo settings) dice si se cobra; por defecto no.
- **Una sola puerta:** `PlanLimitsService.assertCanAdd(tx, siteId, clave, contar)` y `assertCanCreateSite(tx, ownerId)`. Bloquean la fila padre (`FOR UPDATE`), leen los límites en ese momento y cuentan con la misma transacción que escribe. Panel, carga masiva, jobs y comandos deben usarla.
- **Límites rotos en la base** (editados a mano): se usa `SAFE_LIMITS` (todo en 0), nunca «ilimitado», y queda en el log.
- **Reglas del admin:** siempre hay exactamente un plan por defecto y está activo (se bloquean todas las filas de planes al editar). Cada cambio guarda en auditoría el **antes y el después**, dentro de la transacción (`AuditService.logStrict`): si no se puede auditar, no se cambia.

Rutas: `GET /api/plans` (público) · `GET /api/<admin>/plans` · `PATCH /api/<admin>/plans/:code` (2FA reciente).
