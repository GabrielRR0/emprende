# _compartido/base

Punto de partida de `pnpm template:new <categoria> <id>`: el script copia esta carpeta (cambiando `__ID__` y
`__CATEGORY__`) y genera `manifest.ts`, `pages/` y `fixtures/demo.json` con las páginas obligatorias de la categoría.
No es una plantilla: las carpetas que empiezan con `_` no se registran ni se sincronizan. `README.md` es el README que
recibe la plantilla nueva.
