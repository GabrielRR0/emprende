# pages

| Ruta | Archivo |
|---|---|
| todo (sitios y landing) | `[...path].astro` |
| `/s/<slug>`, `/s/<slug>/...` | `[...path].astro` (sitio abierto por ruta: lo pinta o hace 301 según el modo de direcciones; solo en el dominio raíz) |
| `/store-api/*` | `store-api/[...path].ts` (proxy de la tienda, sitio por subdominio) |
| `/s/<slug>/store-api/*` | `s/[slug]/store-api/[...path].ts` (proxy de la tienda, sitio por ruta) |
| `/preview`, `/preview/<id>/...` | `preview/` (solo con `SITES_PREVIEW=1`, en el dominio raíz) |

Las rutas no tienen lógica propia: usan `src/lib/` y los componentes de `src/components/`.
