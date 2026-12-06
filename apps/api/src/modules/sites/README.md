# sites
El sitio de cada emprendedor: `<slug>.<dominio de SITES_BASE_URL>` (en desarrollo `http://<slug>.localhost:4321`).

- **Slug:** reglas y reservados en `@app/shared` (`slugProblem`, `RESERVED_SLUGS`). Es único en la base: si dos lo piden a la vez, el segundo recibe 409 `SLUG_TAKEN`.
- **Crear:** en una transacción, `PlanLimitsService.assertCanCreateSite` (fila del usuario bloqueada) y `TemplatesService.usable`. El sitio nace con el plan por defecto, el tema por defecto y `es`.
- **Estado:** `status` (DRAFT/PUBLISHED) lo decide el emprendedor; la **suspensión** del admin va aparte (`suspendedAt`), así suspender y reactivar no cambia si estaba publicado.
- **Cambiar de plantilla:** solo dentro de la misma categoría; el contenido se conserva (se guarda por clave de página y sección).
- **Cache pública:** todo cambio visible sube `version` y borra la clave exacta `publicSiteCacheKey(slug)`. Al suspender o reactivar una **cuenta** (admin-users) se borran sus sitios (`forgetOwnerSites`).
- **Pertenencia** (`services/access/site.policy.ts`): solo el dueño ve y edita; los demás reciben 404 y queda `access.denied`.

Rutas: `GET /api/sites/mine` · `GET /api/sites/slug-check?slug=` · `POST /api/sites` · `GET|PATCH /api/sites/:id` · `POST /api/sites/:id/publish|unpublish` · admin: `GET /api/<admin>/sites` (cursor) · `PATCH /api/<admin>/sites/:id/suspension`.
