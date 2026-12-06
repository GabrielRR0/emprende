# contracts
| dto | Para qué ruta |
|---|---|
| resolve-site-query.dto.ts | `GET /api/public/sites/resolve?host=` |

La respuesta es `SiteData` de `@app/shared` (el mismo tipo que reciben las plantillas), por eso no hay `resources/` aquí: el contrato vive en el paquete compartido para que API y plantillas no se desalineen.
