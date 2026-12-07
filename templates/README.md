# @app/templates

Aquí viven **todas las plantillas** de sitio y de tienda. Los clientes eligen una al crear su sitio y los devs agregan
nuevas con un PR. `apps/sites` las pinta con el `SiteData` que entrega el API.
Las plantillas son código de terceros (PR de otros devs) y el contenido lo escribe cada cliente: **las dos cosas se
tratan como no confiables**. Por eso hay una estructura fija, piezas obligatorias y un revisor (`template:check`).

## Mapa rápido

```
templates/
  README.md                  este mapa
  servicios/                 profesionales y estudios
    servicios-claro/           para freelancers: quién eres, qué ofreces, cómo contactarte
    servicios-estudio/         estudios (marketing, diseño): cifras, servicios numerados, proceso
  productos/                 quien vende productos
    productos-vitrina/         portada grande y destacados con foto
    productos-regalos/         arreglos, regalos y fotos personalizadas
    productos-belleza/         maquillaje, joyas, relojes, gorras y cuidado de piel (crema, portada larga)
  portafolio/                trabajos visuales
    portafolio-galeria/        galería sobria
    tatuajes-kawaii/           tatuadoras: kawaii moderno
    tatuajes-japones/          tatuadores: japonés moderno (sol rojo, kanji)
  local/                     negocios con local
    local-barrio/              carta, horario y ubicación
  tienda/                    la tienda de un sitio (/tienda, producto y carrito)
    tienda-vitrina/ tienda-lista/ tienda-regalos/
  _compartido/               lo que usan TODAS (no es una plantilla)
    ui/                        piezas seguras: Link, Image, Button, RichText, Document y bloques de sección
    textos/                    textos comunes en español e inglés (menú, contacto, "hecho con")
    base/                      punto de partida de `pnpm template:new`
  scripts/                   check, new y dev (los comandos `pnpm template:*`)
  tests/                     pruebas del revisor y de las piezas compartidas
  registry.ts                lo único que importa apps/sites
```

Regla para ubicar una plantilla nueva: `templates/<categoría>/<id>/`. La categoría la define el tipo de negocio (qué
páginas necesita) y el `id` es único (`<categoría>-<nombre>`). Dentro de una categoría las plantillas son
intercambiables: comparten páginas y secciones, así el cliente conserva su contenido al cambiar de diseño.

## Carpetas

| Carpeta | Qué es |
|---|---|
| `<categoria>/<id>/` | una plantilla (categorías: `servicios`, `productos`, `portafolio`, `local`; `tienda`: la tienda de un sitio, con `/tienda`, `/tienda/producto/<slug>` y `/tienda/carrito`) |
| `_compartido/ui/` | primitivas obligatorias (`Link`, `Image`, `RichText`, `Document`...) y bloques de sección listos |
| `_compartido/textos/` | textos comunes a todas las plantillas (menú, contacto, "hecho con") |
| `_compartido/base/` | punto de partida de `pnpm template:new` (no es una plantilla) |
| `scripts/` | `check.mjs`, `new.mjs`, `dev.mjs` |
| `tests/` | reglas del check (con plantillas maliciosas) y utilidades de `_compartido/ui` |
| `registry.ts` | lo único que importa `apps/sites`: lee las carpetas con `import.meta.glob` |

Las carpetas que empiezan con `_` no son plantillas: no se registran ni se sincronizan.

## Estructura de una plantilla (template:check la exige)

```
<categoria>/<id>/
  manifest.ts            id (= carpeta), categoria (= carpeta padre), nombre {es,en}, minPlan, paginas y secciones
  pages/<pagina>.astro   una por pagina del manifiesto; solo compone secciones (maximo 40 lineas)
  sections/<key>/        una carpeta por seccion usada: su componente y su index.ts (unica entrada)
  layout/Layout.astro    usa _compartido/ui/Document; Header y Footer al lado
  theme.css              solo variables --tpl-* y reglas dentro de .tpl-<id> (tambien dentro de @media / @supports)
  i18n/es.json, en.json  textos fijos, mismas claves
  fixtures/demo.json     contenido de ejemplo (debe pasar la validacion del manifiesto)
  README.md
```

## Manifiesto

Es lo único que el API sabe de la plantilla (`pnpm templates:sync` lo carga): páginas, secciones y los campos que el
emprendedor puede editar (`text`, `richtext`, `url`, `image`, `color`, `boolean`, `number`, `list`). El API valida
todo contenido contra estos campos antes de guardarlo. Debe cumplir el contrato de su categoría
(`packages/shared/src/templates/categories.ts`): páginas obligatorias y opcionales. Cambiar de plantilla dentro de la
misma categoría conserva el contenido si las secciones se llaman igual.

## Reglas (template:check)

- **Primitivas obligatorias:** enlaces con `_compartido/ui/Link` o `_compartido/ui/Button` (solo `https:`, `mailto:`, `tel:` o rutas
  internas; los externos con `rel="noopener noreferrer nofollow ugc"`), imágenes con `_compartido/ui/Image` (solo de la
  plataforma), texto enriquecido con `_compartido/ui/RichText` (nunca HTML crudo).
- **Prohibido:** `set:html`, `v-html`, `innerHTML`, `eval`, `is:inline`, `<script>`, `<iframe>`, `<img>`, `<a>`,
  `<link>`/`<meta>`, `fetch` y similares, `import.meta.env`/`process.env`, `localStorage`/cookies, URLs absolutas,
  atributo `style`, manejadores `on*=`, `client:only`, `@import`/`url()` y `client:load` sin comentario.
- **Imports:** solo `@app/shared`, `@app/store-kit/vue` (las islas de la tienda; el carrito y el cliente del API no se
  importan desde una plantilla), `astro`, `vue`, `_compartido/ui`, `_compartido/textos` y archivos de la propia plantilla. Una sección no
  importa a otra; desde fuera, una sección se importa solo por su `index.ts`.
- **Textos:** ningún texto visible escrito directo (ni en `alt`, `title`, `aria-label`): todo sale de `t('clave')` o
  del contenido. Cada clave usada existe; `es.json` y `en.json` tienen las mismas.
- **Tamaño:** archivos de máximo 150 líneas, páginas de 40, y hasta 40 KB de CSS propio por plantilla (tope de seguridad para que ninguna pagina se vuelva pesada; una plantilla puede tener todos los estilos que necesite para verse unica).
- **Fixture:** pasa la misma validación que el API aplica al contenido real.

Además `CODEOWNERS` debe exigir la aprobación de un mantenedor en todo PR que toque `packages/templates/**`.

## Plantillas de tienda (categoría `tienda`)

- Páginas `catalogo`, `producto` y `carrito`; con un enlace `/pedido/<token>` la página `carrito` muestra el seguimiento.
  Reciben `ctx.store` (rutas, clave pública de Turnstile y el producto de la ficha) y los datos del sitio en `site.store`.
- La ficha va en HTML (para Google); solo las islas de `@app/store-kit/vue` se hidratan, con `client:visible`. No traen
  estilos: el aspecto (`.sk-*`) es de `theme.css`, y es lo que distingue una tienda de otra.
- El menú es el del sitio (más "Tienda"): una tienda no define el suyo.

## Claro y oscuro, y el color de la marca

Toda plantilla nueva debe verse bien en **modo claro y oscuro** y teñirse con el color de la marca (`--brand-primary`, que elige **solo el administrador** del sitio; el visitante no lo cambia). Receta de `productos-regalos` y `tienda-regalos`:

- Una sola paleta con `light-dark()` y `color-scheme: light dark` (sigue el equipo del visitante); fondos, tarjetas y bordes salen de `color-mix(in srgb, var(--brand-primary) N%, ...)`, no solo los botones.
- Un boton para invertir el modo: casilla `.tpl-mode` + etiqueta `.tpl-toggle` (la plataforma las maneja con un script en linea de `_compartido/ui/theme.ts`, `MODE_SCRIPT`): guarda la eleccion en `localStorage` del sitio y la aplica en `<html data-theme>` ANTES de pintar, asi se mantiene al cambiar de pagina. La plantilla solo pone el markup; el esquema forzado (`color-scheme !important`) lo emite la plataforma. Si el administrador deja el sitio en solo claro o solo oscuro (`theme.mode`), no hay script y `.tpl-toggle`/`.tpl-mode` se ocultan: no los reemplaces ni dependas de ellos.
- Los textos secundarios usan colores fijos con buen contraste sobre fondos teñidos (probado con rosa, rojo, azul, verde, violeta, lima, celeste y amarillo).

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm templates` | galería de todas con sus fixtures: http://localhost:4321/preview |
| `pnpm template:dev <id> [--lang en]` | una plantilla con recarga en vivo |
| `pnpm template:new <categoria> <id>` | plantilla nueva desde `_compartido/base` (pasa el check sin tocarla) |
| `pnpm template:check [id]` | revisa una o todas |
| `pnpm test:templates` | tests del check y de `_compartido/ui` (el render de cada plantilla se prueba en `pnpm test:sites`) |

## Cómo agregar una plantilla

1. `pnpm template:new servicios servicios-mia`
2. `pnpm template:dev servicios-mia` y ajusta secciones, `theme.css` e `i18n/`.
3. `pnpm template:check servicios-mia` y `pnpm test:sites` (renderiza cada página en cada idioma).
4. PR. Al desplegar, `pnpm templates:sync` la suma al catálogo (llega activa; el admin puede apagarla o destacarla).

## Límite conocido

Todas las plantillas se sirven desde una sola ruta de `apps/sites`, así que su CSS va en una hoja común (~14 KB hoy,
~3 KB comprimida). Por eso los estilos de cada plantilla van dentro de `.tpl-<id>` y el check pone un tope por
plantilla. Si la hoja crece demasiado, el paso siguiente es una ruta por plantilla.
