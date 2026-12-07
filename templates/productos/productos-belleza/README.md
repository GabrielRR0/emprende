# productos-belleza (categoria productos)

Plantilla para tiendas de **maquillaje, joyas, pulseras, relojes, gorras y cuidado de piel**: crema elegante, titulares en serif, fotos en arco y una portada larga pensada para generar confianza.

## Claro y oscuro, y el color de la marca

- **Claro u oscuro:** sigue el equipo del visitante (`prefers-color-scheme`). El boton de la cabecera lo invierte y la plataforma recuerda la eleccion en el navegador de la visita (localStorage de ese sitio, sin cookies) al cambiar de pagina. El administrador del sitio puede dejar ambos modos, solo claro o solo oscuro (en esos dos no hay boton ni script).
- **Color:** sale de `--brand-primary`, que elige **solo el administrador** del sitio. Tiñe fondos suaves, arcos y detalles en los dos modos.

## Paginas y secciones

- home: hero, marcas, categorias, destacados, confianza (razones y cifras), nosotros, pasos, asesoria, opiniones, pagos (medios y politica), faq, ubicacion, cta
- about: historia
- contacto: contacto
- destacados (opcional): productos
- testimonios (opcional): testimonios

`about`, `contacto`, `destacados` y `testimonios` son las mismas que las de `productos-regalos` y `productos-vitrina`: al cambiar entre plantillas se conserva su contenido.

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`).
- Probar: `pnpm template:dev productos-belleza` (y `--lang en`). Validar: `pnpm template:check productos-belleza`.
