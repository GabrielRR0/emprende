# productos-vitrina (categoria productos)

Plantilla calida y llamativa para quien vende productos (pasteleria, artesania, ropa). Portada grande, destacados con foto y precio, y contacto directo por WhatsApp. El catalogo completo con carrito llega con las plantillas de tienda (fase 3).

## Paginas y secciones

- home: hero, destacados, cta
- about: historia
- contacto: contacto
- destacados (opcional): productos
- testimonios (opcional): testimonios

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`, los colores que elige el cliente).
- Una seccion nueva: carpeta en `sections/<key>/` con su `index.ts`, declararla en `manifest.ts` y sumarla en la pagina.
- Probar: `pnpm template:dev productos-vitrina` (y `--lang en`). Validar: `pnpm template:check productos-vitrina`.
