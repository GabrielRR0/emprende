# lib

| Archivo | Qué hace |
|---|---|
| `request-target.ts` | qué pide un `Host`: landing, sitio, redirección o nada |
| `site-api.ts` | pide el sitio publicado al API con la clave del cliente `sites`; 404 = null, fallas = `SiteApiError` (503) |
| `render-context.ts` | página e idioma de la ruta (`resolveView`) y el `RenderContext` de la plantilla |
| `http.ts` | políticas de cache y cabeceras de seguridad |
