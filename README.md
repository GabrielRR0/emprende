# mitienda (nombre provisional)

Plataforma para que emprendedores, incluso los que recién empiezan, tengan su propia página o tienda eligiendo una
plantilla. Ejemplos: una página para promocionar servicios (alguien de marketing con su información, contactos y
trabajos) o un catálogo con carrito. Hay un plan gratis limitado y planes de pago (mensual, semestral y anual). Durante
la beta no se cobra.

> **Nombre pendiente.** `mitienda` y `emprende` son provisionales. El nombre sale de `APP_NAME` (API) y, en el panel,
> de `src/config/brand.ts`. No lo escribas a mano en el código.

El plan completo (arquitectura, plantillas, seguridad, pagos por reporte, mapas, fases) está en
[docs/PLAN.md](docs/PLAN.md). Las convenciones están en [docs/CONVENCIONES.md](docs/CONVENCIONES.md), copiadas de
proyectoAlquiler.

## Estado actual

| Parte | Estado |
|---|---|
| **Fase 0: base** | **Lista.** Monorepo pnpm; API NestJS con la infraestructura de proyectoAlquiler (auth con contraseña, passkeys, 2FA y Google; seguridad; auditoría; ajustes; health); roles `MERCHANT` (emprendedor) y `ADMIN`; esquema y migraciones por tema; `packages/shared`; `packages/map-kit` (copiado de creati) con sus tests. |
| **Fase 1: API núcleo** | **Lista.** `plans` (gratis con 20 productos, básico y pro; límites editables sin deploy; cobro apagado en la beta), `templates` (catálogo y `pnpm templates:sync`), `sites`, `site-content` y `public` (sitio por host, con cache). |
| **Fase 2: sitios y plantillas** | **Lista.** `apps/sites` (Astro SSR: sitio por subdominio, `/s/<slug>` con 301, `/en`, hreflang, CSP con hashes, cache en el CDN, vista previa); `templates` con `_compartido/ui` (primitivas seguras y bloques), las plantillas de sitio (ver [templates/README.md](templates/README.md) para el catálogo) y `template:check` / `template:new`. |
| Fase 3: catálogo y tienda | Hecha: `catalog`, `media`, `orders`, `payment-methods`, `payments`, `locations`, `customers`, `leads`, `store-kit` (carrito e islas), las 2 plantillas de tienda y las rutas `/tienda`, `/pedido` y `/store-api` de apps/sites. El checkout elige el punto de entrega con el mapa (map-kit). Falta que el emprendedor edite los textos de la tienda. |
| Fase 4: panel | En curso: `apps/panel` (Vue) ya tiene ingreso, registro, segundo paso, mis sitios y el asistente "crea tu sitio". Faltan editor, productos, pedidos, pagos, sedes y zonas, clientes, plan y el admin. |
| Fases 5 y 6 | Pendiente: dominios y SEO; cobro de planes al terminar la beta. |

## Cómo levantar el proyecto

Requisitos: **Docker** y **pnpm** (Node 22 o superior). No hace falta crear `.env`.

```bash
pnpm install        # una vez, para editor, lint y tests locales
pnpm dev            # = docker compose up
```

Al arrancar, la API aplica las migraciones en orden y siembra las cuentas demo. Los puertos son distintos a los de
proyectoAlquiler, para poder tener los dos levantados:

| Servicio | URL |
|---|---|
| API (salud) | http://localhost:3101/api/health |
| Swagger (solo en desarrollo) | http://localhost:3101/docs |
| Correos (Mailpit) | http://localhost:8027 |
| Postgres | localhost:5434 (usuario, clave y base: `emprende`) |

**Cuentas de ejemplo** (clave `Demo12345`; el seed se niega a correr en producción o contra una base remota):

| Cuenta | Rol |
|---|---|
| admin@demo.local | ADMIN (activa el 2FA antes de entrar al admin) |
| tienda@demo.local | MERCHANT |
| servicios@demo.local | MERCHANT |

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` / `dev:db` / `dev:api` | levanta todo o una parte con Docker |
| `pnpm dev:sites` | `apps/sites` fuera de Docker: http://localhost:4321 (cada sitio en `http://<slug>.localhost:4321`) |
| `pnpm test` | todos los tests (API, sitios, plantillas y map-kit) |
| `pnpm test:api` / `test:sites` / `test:templates` / `test:map-kit` | una parte |
| `pnpm test:module <modulo>` | tests de un módulo del API |
| `pnpm test:e2e` | e2e del API (necesita `pnpm dev:db`) |
| `pnpm db:create <tema> <nombre>` | migración nueva en `prisma/migrations-src/<tema>/` |
| `pnpm db:migrate` / `db:deploy` / `db:status` / `db:reset` / `db:seed` | migraciones en orden y datos demo |
| `pnpm templates:sync` | carga el catálogo de plantillas desde `templates` (después de `db:deploy` en cada despliegue) |
| `pnpm templates` | galería de todas las plantillas con sus datos de ejemplo (http://localhost:4321/preview) |
| `pnpm template:dev <id>` | una plantilla con recarga en vivo (`--lang en` para verla en inglés) |
| `pnpm template:new <categoria> <id>` | plantilla nueva desde `_compartido/base` con la estructura obligatoria |
| `pnpm template:check [id]` | revisa una o todas: estructura, manifiesto, seguridad, i18n y tamaño |
| `pnpm lint` / `lint:fix` / `format` | estilo |

Cómo se hace una plantilla: [templates/README.md](templates/README.md). Cómo se sirve un sitio: [apps/sites/README.md](apps/sites/README.md).

## Estructura

```
apps/
  api/               NestJS 11 + Prisma (Postgres de Supabase usado solo como base de datos)
  panel/             panel del emprendedor (Vue 3 + Vite)
  sites/             los sitios públicos (Astro SSR): pinta cada plantilla con los datos del API
templates/           LAS PLANTILLAS de sitio y de tienda (lo que eligen los clientes y agregan los devs)
  servicios/ productos/ portafolio/ local/ tienda/   una carpeta por categoría; dentro, una por plantilla
  _compartido/       piezas que usan todas: ui/ (primitivas seguras), textos/ (es y en), base/ (punto de partida)
packages/
  shared/            enums y contratos compartidos por api, panel y sitios
  map-kit/           mapa (MapLibre) con adaptador Vue: sedes y zonas de entrega
  store-kit/         carrito y checkout (islas Vue) de las tiendas
docs/                PLAN, CONVENCIONES, SEGURIDAD, DESPLIEGUE...
```
