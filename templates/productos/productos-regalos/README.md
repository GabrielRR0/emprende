# productos-regalos (categoria productos)

Plantilla para emprendimientos de **arreglos, regalos personalizados y fotos**: portada con ramo (o la foto del emprendedor), categorias, destacados, banda de fotos magneticas, como pedir y pedido por WhatsApp.

## Claro y oscuro, y el color de la marca

- **Claro u oscuro:** sigue el equipo del visitante (`prefers-color-scheme`). El boton de la cabecera lo invierte y la plataforma recuerda la eleccion en el navegador de la visita (localStorage de ese sitio, sin cookies) al cambiar de pagina. El administrador del sitio puede dejar ambos modos, solo claro o solo oscuro (en esos dos no hay boton ni script).
- **Color:** todo sale de `--brand-primary`, el color que elige **solo el administrador** del sitio (el visitante no lo cambia). Tiñe fondos, tarjetas y bordes en los dos modos, no solo los botones. Los textos se calculan con colores propios (`--tpl-*` con `color-mix`).

## Paginas y secciones

- home: hero, categorias, destacados, fotos, pasos, cta
- about: historia
- contacto: contacto
- destacados (opcional): productos
- testimonios (opcional): testimonios

Las paginas `about`, `contacto`, `destacados` y `testimonios` son las mismas que las de `productos-vitrina`: al cambiar entre las dos plantillas se conserva su contenido.

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`).
- Probar: `pnpm template:dev productos-regalos` (y `--lang en`). Validar: `pnpm template:check productos-regalos`.
