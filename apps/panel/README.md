# @app/panel

Panel del emprendedor: Vue 3 + Vite (SPA). Es lo que más adelante envuelve Capacitor (cliente `x-app-client: mobile`).
Hoy: ingreso, registro con verificación de correo, segundo paso del login (código TOTP, de respaldo o por correo),
lista de mis sitios, el asistente "crea tu sitio" y las sedes y zonas de entrega con mapa (`support/map-kit`). Lo demás de la fase 4 (editor, productos, pedidos, pagos, sedes,
clientes, plan y admin) se suma módulo a módulo.

## Estructura (igual que el web de proyectoAlquiler, portada a Vue)

```
src/
  config/env.ts        único lector de import.meta.env (VITE_*) · brand.ts: nombre de la plataforma
  lib/api.ts           único cliente HTTP: token solo en memoria, UN refresh a la vez, reintento del 401
  lib/latest.ts        "gana la última petición" (respuestas tardías no pisan lo nuevo)
  support/i18n/        vue-i18n (es principal, en); un test compara las claves de es y en
  modules/<x>/         components/ · composables/ · services/ · tests/ · index.ts (única puerta del módulo)
  app/                 router (con guardia), App.vue, main.ts
```

- Cada módulo se importa solo por su `index.ts` (regla `local/no-internal-imports`); las pantallas se cargan bajo
  demanda desde ahí (`authPages`, `sitesPages`).
- Las pantallas no arman rutas ni cabeceras: llaman a `services/`, que usan `lib/api.ts`.
- Los errores se muestran por su `code` estable (`errors.<CODE>` en i18n); sin código, el mensaje del API.
- Tailwind v4 sin preflight (solo tema y utilidades) más un reinicio mínimo y unas clases de componentes en
  `assets/main.css`.

## Reglas de front que se cuidan (y tienen test)

- Una respuesta tardía no pisa a una más nueva (disponibilidad del slug, carga de plantillas, mis sitios).
- El formulario se bloquea mientras guarda y el candado se toma **antes** de esperar al API (un doble clic no crea
  dos sitios).
- El destino tras ingresar (`?next=`) solo acepta rutas internas.
- Si otra persona toma la dirección mientras se completa el asistente, vuelve al paso 1 con el aviso.

## Entorno

`VITE_API_URL` (en producción vacío = mismo dominio), `VITE_APP_CLIENT_KEY`, `VITE_ADMIN_API_PREFIX`,
`VITE_SITES_BASE_URL`. En desarrollo no hace falta nada: usa el API en `http://localhost:3101`.

## Comandos

`pnpm dev:panel` · `pnpm test:panel` · `pnpm --filter @app/panel build` · `pnpm --filter @app/panel typecheck`.
