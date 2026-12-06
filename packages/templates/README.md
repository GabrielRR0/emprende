# @app/templates

Plantillas de sitio (Astro). Una carpeta por plantilla; `apps/sites` las pinta con el `SiteData` que entrega el API.
Las plantillas son código de terceros (PR de otros devs) y el contenido lo escribe cada cliente: **las dos cosas se
tratan como no confiables**. Por eso hay una estructura fija, primitivas obligatorias y un revisor (`template:check`).

## Carpetas

| Carpeta | Qué es |
|---|---|
| `<categoria>/<id>/` | una plantilla (categorías: `servicios`, `productos`, `portafolio`, `local`; `tienda`: la tienda de un sitio, con `/tienda`, `/tienda/producto/<slug>` y `/tienda/carrito`) |
| `_ui/` | primitivas obligatorias (`Link`, `Image`, `RichText`, `Document`...) y bloques de sección listos |
| `_i18n/` | textos comunes a todas las plantillas (menú, contacto, "hecho con") |
| `_base/` | punto de partida de `pnpm template:new` (no es una plantilla) |
| `scripts/` | `check.mjs`, `new.mjs`, `dev.mjs` |
| `tests/` | reglas del check (con plantillas maliciosas) y utilidades de `_ui` |
| `registry.ts` | lo único que importa `apps/sites`: lee las carpetas con `import.meta.glob` |

Las carpetas que empiezan con `_` no son plantillas: no se registran ni se sincronizan.

## Estructura de una plantilla (template:check la exige)

```
<categoria>/<id>/
  manifest.ts            id (= carpeta), categoria (= carpeta padre), nombre {es,en}, minPlan, paginas y secciones
  pages/<pagina>.astro   una por pagina del manifiesto; solo compone secciones (maximo 40 lineas)
  sections/<key>/        una carpeta por seccion usada: su componente y su index.ts (unica entrada)
  layout/Layout.astro    usa _ui/Document; Header y Footer al lado
  theme.css              solo variables --tpl-* y reglas dentro de .tpl-<id>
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

- **Primitivas obligatorias:** enlaces con `_ui/Link` o `_ui/Button` (solo `https:`, `mailto:`, `tel:` o rutas
  internas; los externos con `rel="noopener noreferrer nofollow ugc"`), imágenes con `_ui/Image` (solo de la
  plataforma), texto enriquecido con `_ui/RichText` (nunca HTML crudo).
- **Prohibido:** `set:html`, `v-html`, `innerHTML`, `eval`, `is:inline`, `<script>`, `<iframe>`, `<img>`, `<a>`,
  `<link>`/`<meta>`, `fetch` y similares, `import.meta.env`/`process.env`, `localStorage`/cookies, URLs absolutas,
  atributo `style`, manejadores `on*=`, `client:only`, `@import`/`url()` y `client:load` sin comentario.
- **Imports:** solo `@app/shared`, `@app/store-kit/vue` (las islas de la tienda; el carrito y el cliente del API no se
  importan desde una plantilla), `astro`, `vue`, `_ui`, `_i18n` y archivos de la propia plantilla. Una sección no
  importa a otra; desde fuera, una sección se importa solo por su `index.ts`.
- **Textos:** ningún texto visible escrito directo (ni en `alt`, `title`, `aria-label`): todo sale de `t('clave')` o
  del contenido. Cada clave usada existe; `es.json` y `en.json` tienen las mismas.
- **Tamaño:** archivos de máximo 150 líneas, páginas de 40, y hasta 10 KB de CSS propio por plantilla.
- **Fixture:** pasa la misma validación que el API aplica al contenido real.

Además `CODEOWNERS` debe exigir la aprobación de un mantenedor en todo PR que toque `packages/templates/**`.

## Plantillas de tienda (categoría `tienda`)

- Páginas `catalogo`, `producto` y `carrito`; con un enlace `/pedido/<token>` la página `carrito` muestra el seguimiento.
  Reciben `ctx.store` (rutas, clave pública de Turnstile y el producto de la ficha) y los datos del sitio en `site.store`.
- La ficha va en HTML (para Google); solo las islas de `@app/store-kit/vue` se hidratan, con `client:visible`. No traen
  estilos: el aspecto (`.sk-*`) es de `theme.css`, y es lo que distingue una tienda de otra.
- El menú es el del sitio (más "Tienda"): una tienda no define el suyo.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm templates` | galería de todas con sus fixtures: http://localhost:4321/preview |
| `pnpm template:dev <id> [--lang en]` | una plantilla con recarga en vivo |
| `pnpm template:new <categoria> <id>` | plantilla nueva desde `_base` (pasa el check sin tocarla) |
| `pnpm template:check [id]` | revisa una o todas |
| `pnpm test:templates` | tests del check y de `_ui` (el render de cada plantilla se prueba en `pnpm test:sites`) |

## Cómo agregar una plantilla

1. `pnpm template:new servicios servicios-mia`
2. `pnpm template:dev servicios-mia` y ajusta secciones, `theme.css` e `i18n/`.
3. `pnpm template:check servicios-mia` y `pnpm test:sites` (renderiza cada página en cada idioma).
4. PR. Al desplegar, `pnpm templates:sync` la suma al catálogo (llega activa; el admin puede apagarla o destacarla).

## Límite conocido

Todas las plantillas se sirven desde una sola ruta de `apps/sites`, así que su CSS va en una hoja común (~14 KB hoy,
~3 KB comprimida). Por eso los estilos de cada plantilla van dentro de `.tpl-<id>` y el check pone un tope por
plantilla. Si la hoja crece demasiado, el paso siguiente es una ruta por plantilla.
