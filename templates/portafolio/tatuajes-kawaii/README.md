# tatuajes-kawaii (categoria portafolio)

Plantilla **kawaii moderna** para tatuadoras: cabecera flotante de cristal, titular grande, tarjeta con foto (o conejito y fantasma ilustrados), aviso flotante, portafolio en cuadricula con fotos que hacen zoom, pasos numerados, preguntas en desplegables y un bloque final redondeado. La reserva va por la pagina de contacto (WhatsApp o correo): los sitios aun no tienen formularios propios.

## Claro y oscuro, y el color de la marca

- Sigue el equipo del visitante (`color-scheme` + `light-dark()`); el boton de la cabecera lo invierte solo con CSS, sin JavaScript ni cookies (vale en la pagina que se ve).
- Todo sale de `--brand-primary`, el color que elige **solo la tatuadora**: tiñe fondos, tarjetas, botones y brillos en los dos modos.
- El texto con el color de la marca (`--brand-ink` / `--brand-ink-dark`) lo calcula la plataforma para que se lea con cualquier color. Sin fuentes externas: `ui-rounded` con respaldo del sistema.

## Paginas y secciones

- home: hero (aviso, titular, botones, chips, foto y aviso flotante), cinta, seleccion (hasta 5 trabajos), pasos, faq, cta
- trabajos: galeria · contacto: contacto · about (opcional): perfil · testimonios (opcional): testimonios

Mismas paginas que `portafolio-galeria` y `tatuajes-japones`: al cambiar entre ellas se conserva el contenido.

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves). Todo el estilo vive en `theme.css` (tope de 10 KB de CSS por plantilla: va compacto).
- Probar: `pnpm template:dev tatuajes-kawaii` (y `--lang en`). Validar: `pnpm template:check tatuajes-kawaii`.
