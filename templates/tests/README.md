# tests

- `check.test.ts`: copia una plantilla real a una carpeta temporal, le mete **una** falta (set:html, script externo,
  fetch, import prohibido, archivo de 400 líneas, sección que importa a otra, texto escrito a mano, CSS global,
  enlace `javascript:` en el fixture...) y exige que `template:check` la rechace. También prueba `template:new`.
- `ui.test.ts`: utilidades de `_compartido/ui` (enlaces, imágenes, texto enriquecido, tema, i18n).

El render de cada plantilla (cada página, cada idioma, contenido malicioso) está en `apps/sites/test/render.test.ts`.
