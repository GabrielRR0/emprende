# scripts

| Script | Comando | Qué hace |
|---|---|---|
| `check.mjs` | `pnpm template:check [id]` | revisa estructura, manifiesto, fixture, seguridad, imports, textos y tamaño |
| `new.mjs` | `pnpm template:new <categoria> <id>` | crea una plantilla desde `_compartido/base` con las páginas obligatorias de la categoría |
| `dev.mjs` | `pnpm templates` / `pnpm template:dev <id>` | levanta `apps/sites` en modo vista previa |

`check.mjs` y `new.mjs` usan `@app/shared` compilado (los comandos de la raíz lo compilan antes). Aceptan
`--root <carpeta>` para trabajar sobre otra carpeta (lo usan los tests).
