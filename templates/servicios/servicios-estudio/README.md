# servicios-estudio (categoria servicios)

Plantilla para profesionales y estudios (marketing, diseño, consultoria): titular grande con cifras, servicios numerados, proceso en pasos, trabajos y testimonios.

## Claro y oscuro, y el color de la marca

- Sigue el equipo del visitante (`color-scheme` + `light-dark()`); el boton de la cabecera lo invierte solo con CSS, sin JavaScript ni cookies (vale en la pagina que se ve).
- Todo sale de `--brand-primary`, el color que elige **solo el administrador** del sitio: tiñe fondos, tarjetas y bordes en los dos modos.

## Paginas y secciones

- home: hero, destacados, proceso, cta
- about: historia
- servicios: lista, cta
- contacto: contacto
- portafolio (opcional): trabajos
- testimonios (opcional): testimonios

Las paginas `about`, `servicios`, `contacto`, `portafolio` y `testimonios` son las mismas que las de `servicios-claro`: al cambiar entre las dos plantillas se conserva su contenido.

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves).
- Colores y espacios: `theme.css` (variables `--tpl-*` sobre `--brand-*`).
- Probar: `pnpm template:dev servicios-estudio` (y `--lang en`). Validar: `pnpm template:check servicios-estudio`.
