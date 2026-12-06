# __ID__ (categoria __CATEGORY__)

Describe aqui para quien es la plantilla y que la distingue.

## Como se edita

- Paginas: `pages/<pagina>.astro` solo compone secciones (maximo 40 lineas).
- Secciones: `sections/<key>/` con su componente y su `index.ts`; se declaran en `manifest.ts` con sus campos.
- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`).
- Probar: `pnpm template:dev __ID__`. Validar: `pnpm template:check __ID__`.
