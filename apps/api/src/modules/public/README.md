# public
Lo que consumen los sitios públicos (`apps/sites`): `GET /api/public/sites/resolve?host=` devuelve `SiteData` de `@app/shared`.

- Solo se ve si el dueño lo **publicó**, el admin **no lo suspendió** y la **cuenta** del dueño está activa; si no, 404 igual que un host inexistente.
- Sin ids internos ni datos del dueño; sin cookies. `Cache-Control` público (`CACHE_POLICIES.publicSite`).
- Cache del servidor por slug; la borran sites, site-content y admin-users en cada cambio visible.
- Hoy solo subdominios de `SITES_BASE_URL`; los dominios propios llegan en la fase 5.
- `@SitesServer()`: el servidor de `apps/sites` llama con su clave propia (`x-app-client: sites`, `APP_CLIENT_KEY_SITES`). Ese cliente no pasa por el límite por IP (todas las visitas llegan desde sus pocas IPs) y solo puede usar las rutas marcadas así; con su clave, cualquier otra ruta responde 403. Ver `test/e2e/cliente-sitios.e2e-spec.ts`.
