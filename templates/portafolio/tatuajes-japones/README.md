# tatuajes-japones (categoria portafolio)

Plantilla **japonesa moderna** para tatuadores y estudios (irezumi, tradicional, anime hardcore): estetica de cine con sol rojo y resplandor, montañas en capas, titulares en serif japonesa, sello con kanji y texto vertical (los escribe el cliente), cinta de avisos, portafolio en cuadricula, numerales en kanji (一二三四) y un bloque final redondeado. La reserva va por la pagina de contacto.

## Claro y oscuro, y el color de la marca

- Sigue el equipo del visitante (`color-scheme` + `light-dark()`); el boton de la cabecera lo invierte solo con CSS, sin JavaScript ni cookies.
- El bermellon es `--brand-primary`, el color que elige **solo el administrador** del sitio: tiñe resplandores, botones, sello y fondos en los dos modos. El texto con el color de la marca lo calcula la plataforma (`--brand-ink` / `--brand-ink-dark`).
- Sin fuentes externas: serif japonesa del sistema (`Hiragino Mincho`, `Yu Mincho`, `Noto Serif JP`) con respaldo `Georgia`.

## Paginas y secciones

- home: hero (con sello y texto vertical editables), cinta, seleccion (hasta 5 trabajos), pasos, faq, cta
- trabajos: galeria · contacto: contacto · about (opcional): perfil · testimonios (opcional): testimonios

Mismas paginas que `portafolio-galeria` y `tatuajes-kawaii`: al cambiar entre ellas se conserva el contenido.

## Como se edita

- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves). Todo el estilo vive en `theme.css` (tope de 10 KB de CSS por plantilla: va compacto).
- Probar: `pnpm template:dev tatuajes-japones`. Validar: `pnpm template:check tatuajes-japones`.
