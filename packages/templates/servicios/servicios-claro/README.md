# servicios-claro (categoria servicios)

Plantilla limpia y luminosa para quien vende servicios (marketing, diseno, asesorias). Portada con foto al lado, tarjetas de servicios con precio opcional y contacto con WhatsApp.

## Paginas y secciones

- home: hero, destacados, cta
- about: historia
- servicios: lista, cta
- contacto: contacto
- portafolio (opcional): trabajos
- testimonios (opcional): testimonios

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`, los colores que elige el cliente).
- Una seccion nueva: carpeta en `sections/<key>/` con su `index.ts`, declararla en `manifest.ts` y sumarla en la pagina.
- Probar: `pnpm template:dev servicios-claro` (y `--lang en`). Validar: `pnpm template:check servicios-claro`.
