# portafolio-galeria (categoria portafolio)

Plantilla sobria, de alto contraste, para mostrar trabajo visual (fotografia, ilustracion, arquitectura). Las fotos mandan; el texto acompana. El fixture esta solo en espanol para probar un sitio sin ingles (sin /en ni selector de idioma).

## Paginas y secciones

- home: hero, seleccion
- trabajos: galeria
- contacto: contacto
- about (opcional): perfil
- testimonios (opcional): testimonios

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`, los colores que elige el cliente).
- Una seccion nueva: carpeta en `sections/<key>/` con su `index.ts`, declararla en `manifest.ts` y sumarla en la pagina.
- Probar: `pnpm template:dev portafolio-galeria` (y `--lang en`). Validar: `pnpm template:check portafolio-galeria`.
