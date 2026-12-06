# pages

| Ruta | Archivo |
|---|---|
| todo (sitios y landing) | `[...path].astro` |
| `/s/<slug>` | `s/[slug].ts` (301, solo en el dominio raíz) |
| `/preview`, `/preview/<id>/...` | `preview/` (solo con `SITES_PREVIEW=1`, en el dominio raíz) |

Las rutas no tienen lógica propia: usan `src/lib/` y los componentes de `src/components/`.
