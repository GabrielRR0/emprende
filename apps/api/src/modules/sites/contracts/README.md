# contracts
| dto | Para qué ruta |
|---|---|
| create-site.dto.ts | crear un sitio (nombre, slug, categoría, plantilla, idiomas) |
| update-site.dto.ts | nombre, plantilla (misma categoría), tema e idiomas |
| slug-check-query.dto.ts | revisar un slug |
| list-sites-query.dto.ts | buscador del admin (por cursor) |
| set-site-suspension.dto.ts | suspender o reactivar |
| site-fields.ts | validadores compartidos (slug, idiomas, recorte) |

| resource | Qué describe |
|---|---|
| site.resource.ts | el sitio (panel), la lista, la revisión de slug y el sitio visto por el admin |
