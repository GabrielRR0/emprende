# contracts
| dto | Para qué |
|---|---|
| content-params.dto.ts | valida `:siteId`, `:pageKey`, `:sectionKey` |
| save-section.dto.ts | contenido de una sección (objeto; el service lo valida contra el manifiesto) |
| set-page-enabled.dto.ts | encender o apagar una página opcional |

`resources/site-content.resource.ts`: páginas con sus campos y contenido, y la sección guardada.
