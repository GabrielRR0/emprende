# services
```
services/
  sites.service.ts                       fachada (también la usan site-content y admin-users)
  access/site.policy.ts                  solo el dueño ve y edita
  catalog/site-catalog.service.ts        mis sitios, uno, revisar slug
  management/site-write.service.ts       crear, editar, publicar (límite del plan, versión y cache)
  admin/site-admin.service.ts            buscar por cursor, suspender y limpiar la cache de una cuenta
```
