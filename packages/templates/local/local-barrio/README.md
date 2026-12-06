# local-barrio (categoria local)

Plantilla calida para negocios con local (cafe, restaurante, peluqueria, almacen). Carta agrupada, direccion con "Como llegar", horario y WhatsApp. El mapa embebido llega con map-kit (fase 3).

## Paginas y secciones

- home: hero, destacados, cta
- menu: carta
- ubicacion: ubicacion
- contacto: contacto
- about (opcional): historia
- galeria (opcional): fotos

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`, los colores que elige el cliente).
- Una seccion nueva: carpeta en `sections/<key>/` con su `index.ts`, declararla en `manifest.ts` y sumarla en la pagina.
- Probar: `pnpm template:dev local-barrio` (y `--lang en`). Validar: `pnpm template:check local-barrio`.
