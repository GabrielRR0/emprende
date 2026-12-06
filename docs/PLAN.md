# Plan: plataforma de páginas y tiendas para emprendedores (nombre provisional `mitienda`)

## Contexto
Queremos una plataforma donde un emprendedor, incluso uno que recién empieza, cree su página eligiendo una plantilla:
- una página simple de servicios (por ejemplo, alguien de marketing con su info, contactos y trabajos hechos);
- un catálogo con carrito.

Habrá un plan gratis limitado y planes de pago mensual, semestral y anual. En la beta no se cobra.

Los devs frontend deben poder agregar plantillas Astro con un PR al monorepo. El carrito es aparte: tiene lógica compleja con Vue y pocas plantillas.

Las páginas públicas deben cargar muy rápido y posicionar bien en Google. Más adelante habrá una app (Capacitor) para que el emprendedor administre su página.

Inspiración: Treinta (capturas). Planes Básico/Pro, comparativa de funciones, catálogo, cotizaciones.

**Decisiones tomadas con el usuario**
- Backend 100 % NestJS, copiando **a la letra** las convenciones de `proyectoAlquiler/apps/api`.
- Base de datos: Postgres en Supabase **usado solo como base de datos**.
  - Prisma y SQL estándar.
  - Sin RLS, sin Supabase Auth y sin supabase-js para datos.
  - Migrar a otro Postgres será `pg_dump`/`pg_restore` y cambiar `DATABASE_URL`/`DIRECT_URL`.
- Frontend:
  - Astro para las plantillas públicas.
  - Carrito en Astro con islas Vue.
  - Panel del emprendedor en Vue.
  - App futura con Capacitor.
- Dirección del sitio:
  - Subdominio `cliente.mitienda.com` gratis para todos.
  - Además la ruta `mitienda.com/s/cliente`, que redirige con 301 al subdominio.
  - Dominio propio solo en planes de pago.
- Plantillas en el mismo monorepo, una carpeta por plantilla con su manifiesto.

## Arquitectura (monorepo pnpm, igual a proyectoAlquiler)
```
apps/
  api/      NestJS 11 (CommonJS), Prisma, copia de proyectoAlquiler/apps/api
  panel/    Vue 3 + Vite SPA (envolvible con Capacitor) → app.mitienda.com
  sites/    Astro SSR (adapter Vercel) multi-tenant → *.mitienda.com, dominios propios y la landing mitienda.com
packages/
  shared/      enums + contrato público del sitio (SiteData, PlanLimits) usado por api, panel y sites
  templates/   <id>/ = manifest.ts + componentes .astro (plantillas de sitio)
  store-kit/   lógica del carrito (stores nanostores + servicios) + plantillas de tienda con islas Vue
  map-kit/     copia de creati_hogar_best/lib/map-kit (core + adaptador Vue)
docker/, docker-compose.yml, eslint.config.mjs, eslint-rules/, scripts/, docs/, vercel.json
```

### Por qué el panel en Vue SPA y no en Astro
- El panel es una aplicación: sesión, formularios y editor.
- Una SPA de Vite es lo que Capacitor envuelve directamente.
- El API ya distingue `x-app-client: web|mobile`, con el refresh token en cookie en web y en el body en mobile.
- Astro queda solo para lo público, que es donde importa el HTML rápido y el SEO.

### Cómo se sirve cada sitio (rápido y con SEO)
1. El middleware de `apps/sites` lee el `Host`:
   - `cliente.mitienda.com` → slug;
   - dominio propio → lo busca en `domains`;
   - `mitienda.com` → landing;
   - `/s/:slug` → 301 al subdominio.
2. Pide `GET /api/public/sites/:host` (respuesta `SiteData`: plantilla, tema, secciones, N productos destacados). El endpoint tiene caché en el API (`@HttpCache`, Redis).
3. Renderiza la plantilla elegida desde el registro (`import.meta.glob` de `templates/*/manifest.ts`). Sin JS por defecto: solo HTML y CSS.
4. Responde con `Cache-Control: s-maxage=300, stale-while-revalidate=86400`. El CDN de Vercel guarda por host. Al publicar cambios se sube `site.version` y el caché se renueva solo.
5. SEO por host:
   - `sitemap.xml` y `robots.txt` dinámicos;
   - `canonical` al subdominio o al dominio propio;
   - JSON-LD `LocalBusiness`/`Product`;
   - Open Graph;
   - imágenes webp con tamaños.
6. El home muestra solo cierta cantidad de productos o servicios. «Ver más» y los filtros avanzados llevan a `/tienda`, que es la plantilla de tienda con islas Vue (`client:visible`).

### Plantillas (lo que hacen los devs frontend)
- (La estructura exacta y las reglas por categoría están en la sección siguiente.)
- `templates/<categoria>/<id>/manifest.ts` define, validado con zod en CI:
  - `id`, `nombre`, `kind: 'site'`;
  - páginas que ofrece (`home`, `about`, `servicios`, `contacto`, `portafolio`…);
  - secciones con sus campos editables (texto, imagen, lista, color);
  - `minPlan` opcional: **por defecto todas las plantillas son gratis**, y solo algunas se marcan de pago;
  - `preview.webp` y `fixtures` de ejemplo.
- Los componentes `.astro` reciben solo `SiteData` de `@app/shared`. No llaman al API ni leen env.
- El dev agrega una plantilla así:
  1. Copia `templates/_compartido/base/`.
  2. Prueba con `pnpm template:dev <id>`, que renderiza con sus fixtures.
  3. Abre el PR.
  4. CI corre `template:check` (manifiesto, build, peso máximo de JS/CSS y que no importe nada prohibido).
- Al desplegar, el comando `templates:sync` del API inserta o actualiza el catálogo `templates` desde los manifiestos.
- Reglas de lint para plantillas:
  - no importar `@app/api`, `process.env` ni fetch;
  - las islas solo vienen de `store-kit`.
- **Iniciales:** 4 de sitio y 2 de tienda.
  - Sitio:
    1. `servicios` (freelancer/marketing: info, contactos, trabajos);
    2. `catalogo` (productos destacados);
    3. `portafolio` (galería de trabajos);
    4. `local` (negocio con mapa, horario y menú).
  - Tienda:
    1. `tienda-grilla`;
    2. `tienda-lista`.
  - Las dos tiendas comparten la misma lógica de `store-kit` y solo cambian la presentación.

### Convención estricta de plantillas por categoría
Todas las plantillas siguen la misma estructura fija y CI rechaza cualquier desviación:
```
templates/<categoria>/<id>/
  manifest.ts          id, categoria, nombre {es,en}, minPlan, paginas, secciones
  pages/               un .astro por pagina que la categoria exige (home.astro, about.astro, ...); solo compone secciones
  sections/<Seccion>/  una carpeta por seccion declarada en el manifiesto (detalle en "Modularidad obligatoria")
  layout/              Layout.astro + Header/ + Footer/
  i18n/es.json         textos fijos de la plantilla (principal, obligatorio)
  i18n/en.json         mismas claves que es.json (CI compara claves)
  theme.css            solo variables --tpl-* sobre los tokens del sitio (--brand-*, colores elegidos por el cliente)
  islands/             (opcional) componentes Vue para partes dinamicas: galeria/slider, filtros, formulario, contador
                       Astro es el enfoque principal: una isla solo si la parte necesita interaccion
                       Reglas: se hidratan con client:visible o client:idle (client:load solo con comentario que lo justifique),
                       reciben datos por props (sin fetch propio; si necesitan API usan los servicios de store-kit),
                       textos por props desde t(), y entran en el presupuesto de JS de la plantilla
  preview.webp, fixtures/es.json, fixtures/en.json, README.md
```
- **Categorías** (`templates/_categories/<categoria>.ts`). Cada una define su contrato:
  - páginas obligatorias y opcionales;
  - secciones obligatorias;
  - qué datos de `SiteData` usa.
- Categorías iniciales:
  - `servicios`: home, about, servicios, contacto;
  - `productos`: home, about, contacto + destacados que llevan a la tienda;
  - `portafolio`: home, trabajos, contacto;
  - `local`: home, menú/servicios, ubicación con mapa, contacto;
  - `tienda`: catálogo, producto, carrito; usa `store-kit`.
- El manifiesto se valida contra el contrato de su categoría. El panel filtra las plantillas por la categoría del negocio, y cambiar de plantilla dentro de la misma categoría conserva el contenido.
- Lint y CI exigen además:
  - nombres de archivos fijos;
  - ningún texto visible escrito directo (todo sale de `t('clave')` o del contenido del cliente);
  - tokens CSS en vez de colores sueltos;
  - imágenes con `<Image>` de Astro;
  - presupuesto de peso.

### Modularidad obligatoria (una plantilla nunca es un archivo grande)
```
templates/<categoria>/<id>/
  pages/home.astro                 solo compone secciones (sin markup propio, ~30 lineas)
  sections/<Seccion>/              una carpeta por seccion
    <Seccion>.astro                arma la seccion con sus componentes
    components/<Parte>.astro       piezas pequenas (Card, Header, Item...)
    islands/<Parte>.vue            (si hace falta interaccion)
    <seccion>.css                  estilos de la seccion con prefijo .tpl-<id>-<seccion>
    index.ts                       unico punto de entrada de la seccion
  layout/{Layout.astro, Header/, Footer/}
templates/_compartido/ui/            primitivas compartidas OBLIGATORIAS: Image, Link, Button, Price, Heading,
                                   RichText, Icon, LanguageSwitch, WhatsAppButton, MapEmbed (map-kit diferido)
```
- **Topes de tamaño:** `.astro`/`.vue` de máximo 150 líneas, y `pages/*` solo compone (lint `max-lines` por glob).
- **Fronteras:** cada sección se importa solo por su `index.ts`, con la misma regla `local/no-internal-imports` del API. Una sección no importa a otra: comparten solo lo que está en `_compartido/ui`.
- **Primitivas obligatorias:** enlaces, imágenes, precios y texto enriquecido pasan siempre por `_compartido/ui`, y lint prohíbe usar `<img>`, `<a href={...}>` o `set:html` directo. Así toda la seguridad y el rendimiento viven en un solo lugar.

### Seguridad de plantillas y sitios
Las plantillas son código que suben otros devs, y el contenido lo escribe cada cliente. Las dos cosas se tratan como no confiables.

**Al subir una plantilla (CI + revisión)**
- **Revisión obligatoria:** `CODEOWNERS` exige que un mantenedor apruebe todo PR que toque `templates/**`. Los PR desde forks corren CI sin secretos.
- **Imports permitidos solo de:** `astro`, `vue`, `@app/shared` (tipos), `_compartido/ui`, `_compartido/textos`, `store-kit` y archivos de la misma sección.
  - Ninguna plantilla tiene `package.json` propio ni agrega dependencias.
- **Lint lo prohíbe todo esto:**
  - `set:html`, `v-html`, `innerHTML`, `eval`, `new Function`;
  - `<script is:inline>`, scripts o estilos de URLs externas, `<iframe>` (salvo `MapEmbed` de `_compartido/ui`);
  - `fetch`, `XMLHttpRequest`, `WebSocket`;
  - `import.meta.env`, `process.env`, `localStorage` fuera de `store-kit`;
  - URLs absolutas escritas a mano.
- **Revisión del build:** `template:check` revisa el HTML generado con los fixtures y falla si aparece un `<script>` no esperado, un handler `on*=` o un dominio externo.

**Al mostrar contenido del cliente**
- **Escape:** Astro escapa por defecto y `set:html` está prohibido. El texto enriquecido se guarda estructurado (subconjunto de markdown) y solo `_compartido/ui/RichText` lo convierte, con lista blanca de etiquetas.
- **URLs:** las valida el API (DTO) y otra vez `_compartido/ui/Link`. Solo `https:`, `mailto:`, `tel:` y `wa.me`; se rechazan `javascript:`, `data:` y similares. Los enlaces externos llevan `rel="noopener noreferrer nofollow ugc"`.
- **Imágenes:**
  - solo de nuestro Storage;
  - `media` vuelve a codificar con sharp (quita EXIF y scripts);
  - rechaza SVG;
  - comprueba el tipo real (bytes mágicos) y respeta el tope de tamaño.
- **Encabezados por sitio:**
  - CSP estricta (`script-src 'self'` + hashes de las islas, sin `unsafe-inline` en scripts);
  - `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.

**Aislamiento entre sitios y panel**
- **Recomendado:** los sitios de clientes en un dominio separado del panel, como hace GitHub con `github.io` y `github.com`. Por ejemplo, panel y API en `mitienda.com` y los sitios en `*.mitienda.site` (otro dominio corto, unos 10 USD al año, inscrito luego en la Public Suffix List). Así un sitio no puede leer ni fijar cookies del panel.
- **Si se usa un solo dominio:** las cookies del panel deben ser host-only (sin `Domain=.mitienda.com`), con `__Host-` cuando aplique.
- Los sitios públicos no tienen cookies de sesión.
- Toda consulta pública se acota por el sitio resuelto desde el host, nunca por un `siteId` que mande el navegador.
- Los pedidos y mensajes llevan Turnstile + rate limit por IP y por sitio.

### Bilingüe (español principal, inglés segundo)
- **Rutas:** `/` en español y `/en/...` en inglés (estrategia `prefix_except_default`, `i18n` nativo de Astro).
- **SEO:** `hreflang` es/en/x-default en cada página, `<html lang>` correcto y sitemap con las dos versiones.
- **Textos de la plantilla:** salen de `i18n/{es,en}.json` de la plantilla, más un diccionario común en `templates/_compartido/textos/` con textos genéricos («Agregar al carrito», «Contáctanos»…). Si falta una clave en inglés, se usa la del español.
- **Contenido del cliente:**
  - cada campo de texto se guarda como `{ es, en? }` (JSON en las secciones; columnas `name_es`/`name_en` o JSON en productos);
  - el español es obligatorio y el inglés opcional;
  - si un sitio no tiene inglés, se ocultan `/en` y el selector de idioma (bandera `site.locales`).
- **Panel:** `vue-i18n` con `es` por defecto y `en`, con las mismas reglas: claves jerárquicas y los dos archivos se actualizan juntos (test que compara claves).
- **API:** los mensajes de error siguen en español, como en proyectoAlquiler, y llevan un `code` estable para que el front los traduzca.
- **`store-kit`:** sus islas reciben el idioma como prop y usan el diccionario común.

### Carrito (`packages/store-kit`)
- Estado con `nanostores` y `@nanostores/vue`, compartido entre islas y guardado en localStorage por sitio.
- Islas Vue: `ProductFilters`, `ProductGrid` (paginada contra el API), `CartDrawer` y `Checkout`.
- Las respuestas tardías se descartan con `AbortController` + número de secuencia, como en map-kit.
- El checkout sigue el flujo de «Pagos por reporte» (sección siguiente).
- En todo producto, servicio y carrito hay además un botón **WhatsApp** (`_compartido/ui/WhatsAppButton`). Arma el mensaje con lo elegido: producto/servicio, variante, cantidad, precio, total, idioma y enlace al producto.
- El pago en línea queda para después, detrás de una interfaz `PaymentProvider`. El modelo `payments` ya lo admite.

### Pagos por reporte (para todo: pedidos de compradores y, al terminar la beta, planes de la plataforma)
Por ahora no hay pasarela: quien paga envía un **reporte de pago** y quien cobra lo confirma.

**Métodos de cobro del emprendedor (`payment-methods`)**
- El emprendedor registra sus métodos: transferencia bancaria, pago móvil, Zelle, PayPal, efectivo contra entrega, etc. El catálogo de tipos se edita en el admin.
- Cada tipo tiene campos propios validados (banco, titular, documento, teléfono, correo…).
- Los datos se cifran en la base con el `crypto` copiado de proyectoAlquiler.
- **Solo se muestran al comprador cuando el emprendedor acepta su solicitud**: nunca en la página pública, ni en el HTML ni en el API público.

**Flujo de un pedido**
1. El comprador envía la solicitud (pedido como invitado) y recibe el enlace secreto `/pedido/<token>`.
2. El emprendedor la ve en su panel y la **acepta** o la **rechaza** (puede ajustar disponibilidad o precio de envío).
3. Al aceptar, en `/pedido/<token>` aparecen los métodos de cobro y el monto.
4. El comprador envía el **reporte de pago**: método, referencia, monto, fecha y comprobante (imagen que pasa por `media`).
5. El emprendedor **confirma** o **rechaza** el pago (con motivo). El pedido pasa a «pagado», «en entrega» y «entregado».

**Reglas**
- Estados con transiciones permitidas en un solo servicio. Un reporte solo se acepta si el pedido está «aceptado».
- No se aceptan reportes duplicados con la misma referencia y método en el mismo sitio. Se valida dentro de la transacción, con la fila del pedido bloqueada.
- Con el `ADMIN`, el mismo flujo sirve para las suscripciones: el emprendedor reporta el pago de su plan y el admin confirma. Al confirmar se activa el período (mensual, 6 meses o anual).

## Backend `apps/api`: copia a la letra de proyectoAlquiler
**Se copia tal cual**, ajustando nombres y quitando lo exclusivo de alquiler:
- `bootstrap/`, `config/` (zod `env.schema.ts`, `loadEnv`, `production-guard`, `areas/`);
- `common/` (crypto, errors, files, prisma, security con grupos, guards y decorators, storage);
- `support/*` con sus README;
- `routes/`, `database/migration-guard.ts`, `scripts/db.ts`, `scripts/run-tests.js`;
- `test/support/*` (`describeCase`, `createTestApp`, reporter en español, `resource-contract`);
- `jest*.config.js`, los módulos `auth`, `audit`, `health`, `users`, `admin-users`, `settings` y `security/*`;
- `eslint.config.mjs` + `eslint-rules/module-boundaries.mjs`, `.prettierrc`, `.editorconfig`;
- `docs/CONVENCIONES.md` y `docs/BACKEND-MODULAR.md`.

**Plantilla de módulo a seguir:** `apps/api/src/modules/reply-templates/`. Cada módulo lleva:
- `controllers/{public,private/<grupo>}`;
- `contracts/{dto,resources}`;
- `services/` con fachada + temas;
- `access/*.policy.ts`, `utils/`, `tests/` y `README.md`.

**Módulos nuevos**
| Módulo | Responsabilidad |
|---|---|
| `sites` | sitio del emprendedor: slug (único, validado, lista de reservados como `app`, `api`, `www`), plantilla elegida, tema, estado borrador/publicado, `version` |
| `site-content` | páginas y secciones según el manifiesto de la plantilla (JSON validado contra el esquema del manifiesto) |
| `templates` | catálogo sincronizado desde los manifiestos; listar para el panel según el plan |
| `catalog` | productos/servicios, categorías, variantes, imágenes, destacados; búsqueda pública paginada (`chunkById`, índices) |
| `orders` | solicitudes de pedido, aceptar/rechazar, estados, aviso por correo |
| `payment-methods` | métodos de cobro del emprendedor (cifrados), mostrados solo en pedidos aceptados |
| `payments` | reportes de pago (pedidos y suscripciones), confirmar/rechazar, comprobantes |
| `locations` | sedes del negocio y zonas de entrega (varias por sitio) |
| `customers` | clientes del emprendedor armados desde pedidos y mensajes (sin cuenta de comprador en beta) |
| `leads` | formulario de contacto de cada sitio (Turnstile) |
| `media` | subida de imágenes vía `StorageProvider` (Supabase Storage hoy; S3/R2 mañana) |
| `plans` | planes, límites y precios por período (mensual / 6 meses / anual); `PlanLimitsService` |
| `subscriptions` | suscripción del sitio; en beta el cobro está apagado (ajuste en `settings`) y todos están en plan `beta`; después se paga por reporte (`payments`) |
| `domains` | subdominio + dominio propio (paga) vía `support/vercel` (API de dominios de Vercel), verificación DNS |
| `public` | endpoints que consume `apps/sites` (sitio por host, productos, sitemap) con caché |

**Límites del plan gratis.** Se guardan en la tabla `plans` (columna JSON `limits`), con valores iniciales en el seed:
- 1 sitio;
- solo subdominio;
- **20 productos/servicios** (`limits.items = 20`);
- 5 páginas;
- 100 MB de imágenes;
- todas las plantillas, salvo las marcadas de pago.

**Cómo se cambian los límites**
- Desde el admin (pantalla «Planes»), sin deploy, con `@Audit` registrando el valor anterior y el nuevo.
- Cada límite se valida contra un catálogo de claves conocidas (`PLAN_LIMIT_KEYS` en `@app/shared`): números enteros ≥ 0, y `null` = ilimitado.
- Las claves desconocidas se rechazan.

**Distintivo de la plataforma**
- Un enlace mínimo al final del footer («hecho con mitienda», texto pequeño y de bajo contraste). Lo pinta `_compartido/ui/PoweredBy`, así ninguna plantilla lo maneja.
- Los planes de pago pueden ocultarlo (`limits.hideBadge`).

**Cómo se aplican los límites**
- Se aplican en **un solo método**, `PlanLimitsService.assertCanCreate(siteId, recurso, tx)`.
- Corre dentro de la transacción que escribe, con la fila `site` bloqueada (`SELECT … FOR UPDATE`).
- Todas las puertas lo usan: panel, importación masiva y jobs.
- Al bajar de plan no se borra nada: se oculta lo que excede el límite.

**Mapa: sedes y zonas de entrega (módulo `locations`, con `packages/map-kit`)**
- **Sedes («dónde estamos»):**
  - un sitio puede tener varias (`site_locations`: nombre `{es,en}`, dirección, `lat`/`lng`, horario, teléfono);
  - en el panel se marcan con `MapKitPicker`;
  - en el sitio se muestran todas con `MapKitView` (clusters, popup con «Cómo llegar»), cargado de forma diferida con `_compartido/ui/MapEmbed`;
  - también salen en el JSON-LD `LocalBusiness`.
- **Zonas de entrega («dónde entregamos»):**
  - varias por sitio (`delivery_zones`: nombre, centro + radio en km, costo de envío, tiempo estimado, activa);
  - polígonos dibujados quedan para una versión posterior;
  - en el panel se crean sobre el mapa;
  - en el sitio se dibujan como círculos;
  - en el checkout el comprador marca su punto de entrega con el picker.
  - El API calcula en qué zona cae (distancia haversine, función pura con tests), el costo de envío y si hay cobertura. Nunca confía en la zona que mande el navegador.
- Opción «retiro en sede» en el checkout cuando hay sedes.
- El límite de sedes y zonas sale del plan (`limits.locations`, `limits.deliveryZones`).

## Compradores de cada sitio (clientes de los emprendedores)
En la beta **no hay cuentas para compradores**. Pedir registro para comprar en una tienda pequeña espanta ventas, y crearía otro sistema de usuarios por sitio con contraseñas, recuperación y privacidad.
- **Checkout como invitado:** nombre, teléfono/WhatsApp y correo opcional, con Turnstile y rate limit.
- **Seguimiento sin cuenta:** el pedido queda con un enlace secreto (`/pedido/<token>`) para ver su estado.
- **Lista de clientes automática:** el emprendedor la recibe en su panel, armada a partir de pedidos y mensajes (módulo `customers`), como «Creación de clientes» en Treinta. Así sabe quién le compra sin que el comprador cree nada.
- **Después:** cuentas de comprador opcionales (historial, direcciones) como función de plan de pago. El modelo deja `customers` listo para eso: el registro se ata al cliente que ya existe por correo verificado.

## Panel de admin de la plataforma
- **Ubicación:** vive en la misma SPA, en el módulo `admin`. Rutas `/admin/*` protegidas con `<AuthGate roles=['ADMIN']>`; el código se carga solo al entrar, así el emprendedor no lo descarga.
- **Seguridad en el API:** igual que proyectoAlquiler: `@AdminGroup` (rol ADMIN + 2FA obligatoria), prefijo oculto `ADMIN_API_PREFIX`, `@Audit` en toda escritura (con el test que lo exige) y bloqueos de IP.
- **Funciones:**
  - sitios (buscar, suspender, ver como cliente);
  - usuarios;
  - planes, límites y precios (editables sin deploy);
  - interruptor de cobro/beta;
  - catálogo de plantillas (activar o desactivar una plantilla sincronizada, marcar destacadas);
  - dominios propios pendientes;
  - auditoría;
  - métricas básicas (sitios creados, publicados, pedidos).
- **App futura:** el admin no se incluye en la app Capacitor; se usa solo en web.

## Panel `apps/panel` (Vue 3 + Vite)
Se trasladan las convenciones del web de proyectoAlquiler (React → Vue):
- Estructura:
  - `src/modules/<x>/{index.ts, README.md, components/<X>Page.vue, <X>Screen/, composables/use<X>.ts, services/<x>.service.ts, tests/}`;
  - `src/support/<pkg>` con wrappers: `@tanstack/vue-query`, map-kit y motion;
  - `src/lib/api.ts` como único cliente HTTP, portado tal cual (token en memoria, refresh único, `ApiError`, `x-app-client`/`x-app-key`);
  - `src/config/env.ts` como único lector de `import.meta.env`;
  - `config/brand.ts` con el nombre de la plataforma.
- Tailwind v4 sin preflight + variables CSS; vitest con tests de lógica.
- La misma regla `local/no-internal-imports` y `no-restricted-imports` para los paquetes envueltos.
- Pantallas, inspiradas en Treinta:
  - registro/ingreso;
  - asistente «crea tu página» (nombre → slug → tipo de negocio → plantilla con vista previa);
  - editor de secciones;
  - productos;
  - pedidos;
  - mensajes;
  - mi plan (comparativa Básico/Pro como la captura 2, «gratis durante la beta»);
  - dominio.
- Capacitor más adelante: `apps/panel` + `@capacitor/core`, con `x-app-client: mobile`.

## Despliegue Vercel
`vercel.json` con el preset Services, como proyectoAlquiler:
- servicios `api` (nestjs), `panel` (vite) y `sites` (astro);
- rewrites `/api/(.*)` → `api` en todos los hosts, así cada subdominio y dominio propio llama a su propio `/api` sin CORS;
- `has: host app.mitienda.com` → `panel`;
- todo lo demás → `sites`.

Requisitos:
- el subdominio comodín `*.mitienda.com` exige que el dominio use los nameservers de Vercel;
- Vercel Hobby no permite uso comercial, así que al cobrar hay que pasar a Pro.

**Hay que verificar en la doc actual de Vercel** que Services acepta rewrites con `has` por host (está en beta). Si no, `panel` va como proyecto aparte.

Migraciones a mano con `pnpm db:deploy`, como en proyectoAlquiler. Supabase solo aporta las URLs del pooler y Storage.

## Migraciones organizadas por carpeta
- **Esquema dividido por tema:** Prisma con esquema en varios archivos: `apps/api/prisma/schema/{base,auth,sites,plans,catalog,orders,payments,locations,…}.prisma`.
- **Migraciones agrupadas por tema** (fuente de verdad, versionada):
  ```
  apps/api/prisma/migrations-src/
    auth/20261210120000_crear_usuarios/migration.sql
    plans/20261211090000_crear_planes/migration.sql
    plans/20261220100000_limite_zonas_entrega/migration.sql
    catalog/...
  ```
- **Por qué hace falta un paso extra:** Prisma solo entiende una carpeta plana. Por eso `scripts/db.ts`, el mismo script copiado de proyectoAlquiler y ampliado, arma antes de cada comando `prisma/migrations/` (generada e ignorada en git) copiando todas las carpetas.
  - **Orden global por fecha-hora:** así las migraciones corren siempre en el orden en que se crearon, aunque estén en carpetas distintas.
  - El nombre de cada migración no cambia, así que la tabla `_prisma_migrations` sigue coincidiendo.
- **Validaciones del script antes de correr** (falla si encuentra algo):
  - dos migraciones con la misma fecha-hora;
  - una carpeta de tema sin registrar en la lista de temas;
  - una migración ya aplicada que cambió (checksum);
  - una migración suelta fuera de una carpeta de tema.
- **Crear una migración:** `pnpm db:create <tema> <nombre>`. Corre `prisma migrate dev --create-only` y mueve la carpeta creada a `migrations-src/<tema>/`.
- **Resto de los comandos:** `pnpm db:migrate` (local, en orden), `pnpm db:deploy` (producción, en orden), `pnpm db:status` y `pnpm db:reset`. Todos pasan por el mismo `migration-guard` de proyectoAlquiler (sin `dev`/`reset` contra bases remotas).

## Comandos para el equipo
Desde la raíz, documentados en `README.md` y en `docs/COMANDOS.md`:

| Comando | Qué hace |
|---|---|
| `pnpm dev` / `dev:db` / `dev:api` / `dev:panel` / `dev:sites` | levanta todo o una parte con Docker (como proyectoAlquiler) |
| `pnpm templates` | galería local de todas las plantillas con sus fixtures, en es/en, filtrable por categoría |
| `pnpm template:dev <id>` | abre una plantilla con recarga en vivo y fixtures; `--lang en`, `--fixture <nombre>` |
| `pnpm template:new <categoria> <id>` | crea la carpeta de una plantilla nueva desde `_compartido/base` con la estructura obligatoria |
| `pnpm template:check [id]` | valida una o todas (estructura, seguridad, i18n, peso, build) |
| `pnpm test` | todos los tests (api, panel, sites, plantillas, map-kit) |
| `pnpm test:api` / `test:panel` / `test:sites` / `test:templates` / `test:map-kit` | una parte |
| `pnpm test:module <modulo>` | tests de un módulo del API (copiado de proyectoAlquiler) |
| `pnpm test:e2e [archivo]` | e2e del API, todos o uno (`pnpm test:e2e pedidos`) |
| `pnpm test:watch <modulo>` | modo observación |
| `pnpm db:create <tema> <nombre>` / `db:migrate` / `db:deploy` / `db:status` / `db:reset` / `db:seed` | migraciones en orden (sección anterior) |
| `pnpm templates:sync` | carga el catálogo de plantillas en la base desde los manifiestos |
| `pnpm lint` / `lint:fix` / `format` | igual que proyectoAlquiler |

Los comandos cortos en Windows también existen como `scripts/*.ps1`, igual que `dev.ps1`/`test.ps1` en proyectoAlquiler.

## Fases
0. **Base:**
   - monorepo, Docker (postgres 17, redis, mailpit);
   - copia de la infraestructura del API y su lint/tests;
   - `packages/shared`;
   - `map-kit` como paquete con sus tests de límites y bundle (separar de `core.mjs` los imports del proyecto anfitrión).
1. **API núcleo:** `auth` copiado, `sites`, `plans` (con el plan `beta`), `templates:sync`, `public` y `site-content`.
2. **`apps/sites`:** middleware por host, registro de plantillas, `template:dev`/`template:check` y las 4 plantillas de sitio.
3. **Catálogo y tienda:** `catalog`, `media`, `orders`, `payment-methods`, `payments`, `locations`, `leads`, `store-kit` y las 2 plantillas de tienda.
4. **Panel del cliente:** asistente, editor, productos, pedidos (aceptar, confirmar pagos), métodos de cobro, sedes y zonas de entrega en el mapa, clientes y plan.
   **Panel de admin:** sitios, usuarios, planes/límites, plantillas, interruptor de beta y auditoría.
5. **Dominios y SEO:** ruta 301, dominio propio (paga), sitemap/robots/JSON-LD.
6. **Cobro de planes (al terminar la beta):** encender el interruptor; el emprendedor reporta el pago de su plan y el admin lo confirma. Pasarela en línea solo más adelante.

## Archivos de referencia a copiar
- API:
  - `proyectoAlquiler/apps/api/src/{bootstrap,config,common,support,routes,database}`;
  - `apps/api/scripts/db.ts`, `apps/api/test/support/*`;
  - módulo modelo: `apps/api/src/modules/reply-templates/`.
- Lint: `proyectoAlquiler/eslint.config.mjs`, `eslint-rules/module-boundaries.mjs`.
- Infraestructura: `proyectoAlquiler/docker-compose.yml`, `docker/Dockerfile.dev`, `vercel.json`, `docs/CONVENCIONES.md`.
- Front a portar a Vue: `proyectoAlquiler/apps/web/src/lib/api.ts`, `src/config/env.ts`, `src/modules/security/` (estructura modelo).
- Mapas:
  - `creati_hogar_best/lib/map-kit/` (completo);
  - `composables/useMapKit.ts` (como modelo del wrapper);
  - `scripts/map-kit-tests/{boundaries,bundle}.mjs`.

## Verificación
- `pnpm test:api` incluye:
  - unitarios por módulo;
  - e2e en español: «crear sitio», «limite plan gratis», «pedido desde carrito», «slug reservado», «dominio por host»;
  - el contrato de resources.
- Cada regla del plan lleva un test que falla sin el arreglo, por ejemplo:
  - el límite con dos creaciones concurrentes;
  - una importación masiva que respeta el mismo límite.
- `pnpm template:check` valida las 6 plantillas:
  - el manifiesto contra el contrato de su categoría;
  - estructura de carpetas;
  - claves `es.json` = `en.json`;
  - sin texto escrito directo;
  - build y presupuesto de peso.
  - Hay una plantilla «rota» en fixtures de test para comprobar que CI la rechaza.
- Una isla Vue con `client:load` sin comentario, o con fetch propio, hace fallar `template:check`.
- Plantillas «maliciosas» de prueba en fixtures. Cada una debe ser rechazada por CI:
  - `set:html`;
  - `<script src="https://…">`;
  - `fetch`;
  - import de un paquete no permitido;
  - un archivo de 400 líneas;
  - una sección que importa a otra.
- Pruebas de contenido malicioso:
  - un enlace `javascript:alert(1)` se rechaza en el API y `_compartido/ui/Link` no lo muestra;
  - `<script>` en un texto sale escapado;
  - un SVG o un archivo disfrazado de imagen se rechaza en `media`;
  - el sitio A no puede ver pedidos ni productos del sitio B;
  - la respuesta del sitio trae CSP y no trae cookies.
- e2e: pedido como invitado → aparece en `customers` del emprendedor y se consulta por `/pedido/<token>`. Un token ajeno o inventado da 404.
- e2e pagos:
  - los métodos de cobro no aparecen en `/pedido/<token>` ni en el API público antes de aceptar, y sí después;
  - un reporte sobre un pedido no aceptado se rechaza;
  - una referencia duplicada se rechaza, también con dos envíos simultáneos;
  - confirmar un pago cambia el estado;
  - los datos de cobro quedan cifrados en la base.
- e2e plan gratis:
  - el producto 21 se rechaza (también con dos creaciones simultáneas y por importación masiva);
  - al cambiar `limits.items` desde el admin, el nuevo tope rige sin deploy;
  - una clave de límite desconocida o un valor negativo se rechaza.
- Zonas de entrega:
  - tests de la función de distancia (dentro, borde, fuera);
  - e2e: un punto fuera de toda zona no permite la entrega a domicilio;
  - el costo de envío lo calcula el API aunque el navegador mande otro.
- Migraciones:
  - `db:migrate` sobre una base vacía aplica todas las carpetas en orden de fecha;
  - el script falla con dos fechas iguales y con una migración aplicada que fue modificada.
- `template:new` crea una plantilla que pasa `template:check` sin tocarla.
- e2e: las rutas de admin exigen ADMIN + 2FA, y toda escritura de admin lleva `@Audit`.
- Cada plantilla se renderiza en `/` (es) y `/en/` (en) con `hreflang` correcto. Un sitio sin inglés no expone `/en`.
- `pnpm --filter @app/sites build && preview`:
  - `cliente.localhost:4321` muestra su plantilla;
  - `/s/cliente` responde 301;
  - Lighthouse ≥ 95 en rendimiento y SEO en una plantilla de sitio;
  - sin JS en páginas sin carrito.
- `pnpm test:map-kit` y `test:map-kit:bundle`: maplibre no entra en la carga inicial.
- Demo en el navegador (skill `demo-navegador-playwright`): crear cuenta → elegir plantilla → agregar 3 productos → ver el sitio en el subdominio → agregar al carrito con punto de entrega → el emprendedor acepta → el comprador reporta el pago → el emprendedor lo confirma. También el botón de WhatsApp con el detalle de lo elegido.
