# Despliegue en Vercel (monorepo con Services)

La API, el panel y los sitios se despliegan como **un solo proyecto de Vercel** con el preset **Services**, bajo **un solo dominio** (`https://<proyecto>.vercel.app`). Así la cookie de sesión funciona sin comprar dominio y no hace falta CORS.

> **Estado:** configurado según la documentación de Vercel Services (beta), **todavía sin desplegar**. Verificado en local: compilación de los tres servicios y las pruebas. Lo demás (arranque de la API como función, Prisma en el runtime, variables) se ajusta con los registros del primer despliegue. El adaptador de Astro para Vercel no termina de empaquetar en Windows (falla al crear enlaces simbólicos); en Vercel, que es Linux, no ocurre.

## Cómo está armado
`vercel.json` (en la raíz) define tres servicios y las rutas:

| Ruta pública | Servicio | Qué es |
|---|---|---|
| `/api/...` | `api` (`apps/api`) | NestJS como Vercel Function |
| `/s/<slug>/...`, `/_astro/...`, `/robots.txt`, `/sitemap.xml` | `sites` (`apps/sites`) | Astro SSR: los sitios y tiendas de los emprendedores |
| todo lo demás (`/`, `/sitios/...`, `/admin/...`) | `panel` (`apps/panel`) | SPA Vue del emprendedor y del super admin (con redirección a `index.html`) |

- **Los sitios van por ruta, no por subdominio:** `*.vercel.app` no admite subdominios comodín, así que en la prueba cada sitio abre en `https://<proyecto>.vercel.app/s/<slug>`. Cuando haya dominio propio con comodín (`*.midominio.com` apuntando a Vercel) el super admin cambia el modo en **Admin → Ajustes → Direcciones de los sitios** a «subdominio», sin redesplegar (y hay que repartir las rutas por `host` en `vercel.json`).
- **El prefijo no se quita:** cada servicio recibe la ruta original (`/api/auth/login`, `/s/yane/tienda`).
- Los servicios son privados por defecto; solo lo que sale en `rewrites` es público. La regla final `/(.*)` manda todo lo no listado al panel.
- La vista previa de plantillas (`/preview`) no existe en producción (`SITES_PREVIEW` no se permite): el panel muestra dibujos en su lugar.

## Pasos
1. **Base de datos y fotos en Supabase:** `pnpm db:deploy` contra Supabase (migraciones en orden, incluidas las de índices), Data API desactivada, y dos buckets en Storage: `site-media` (público) y `private-files` (privado).
2. En Vercel: **New Project** → el repositorio → Root Directory `./`, preset **Services**. Debe detectar `vercel.json`.
3. **Environment Variables:** una sola lista para los tres servicios (tabla abajo). Las `VITE_*` se leen al compilar el panel.
4. Deploy. Prueba `https://<proyecto>.vercel.app/api/health`, luego el panel en `/` y un sitio en `/s/<slug>`.
5. Las migraciones de Prisma **no** corren en el despliegue: se aplican a mano con `pnpm db:deploy`, y después `pnpm templates:sync` (carga el catálogo de plantillas; sin él un sitio responde 503).
6. Crea al super admin (sección 7, abajo).

## Variables de entorno
Con `NODE_ENV=production` (Vercel lo pone) los servidores **no arrancan** con valores de desarrollo o faltantes. `<URL>` = `https://<proyecto>.vercel.app`.

**API**

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Pooler de transacciones de Supabase (puerto 6543) con `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | Pooler de sesión de Supabase (puerto 5432) |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ENCRYPTION_KEY` | Propios, aleatorios, de 32+ caracteres (los dos JWT distintos). **Respalda la `ENCRYPTION_KEY`** |
| `APP_CLIENT_KEY_WEB`, `APP_CLIENT_KEY_MOBILE`, `APP_CLIENT_KEY_SITES` | Propias. La de `SITES` la comparten el API y `apps/sites` (secreta) |
| `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `API_PUBLIC_URL`, `SITES_BASE_URL` | `<URL>` |
| `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGINS` | `<proyecto>.vercel.app` (sin https) / `<URL>` |
| `ADMIN_API_PREFIX` | Un nombre propio y poco obvio (8+ caracteres) |
| `TRUST_PROXY` | `true` |
| `STORAGE_PROVIDER` | `supabase`, con `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` (secreta) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` | Un SMTP real (sin él nadie puede registrarse: el código llega por correo). Después el admin puede guardar Resend cifrado desde Ajustes y eso manda sobre estas variables |
| `CACHE_DRIVER`, `REDIS_URL` | Opcional (Upstash) para que los límites y cachés valgan entre instancias |
| `TURNSTILE_ENABLED`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Opcional (ver `docs/SEGURIDAD.md`) |

**Panel (se compila con ellas)**

| Variable | Valor |
|---|---|
| `VITE_APP_CLIENT_KEY` | **El mismo valor** que `APP_CLIENT_KEY_WEB` |
| `VITE_ADMIN_API_PREFIX` | **El mismo valor** que `ADMIN_API_PREFIX` |
| `VITE_SITES_BASE_URL` | `<URL>` |
| `VITE_API_URL` | **No la pongas** (mismo dominio: `/api`) |
| `VITE_TEMPLATE_PREVIEW` | `0` (o no la pongas) |

**Sitios (`apps/sites`, solo servidor)**

| Variable | Valor |
|---|---|
| `API_URL` | `<URL>` (el servidor llama al API por su dirección pública) |
| `SITES_BASE_URL` | `<URL>` (el mismo del API) |
| `APP_CLIENT_KEY_SITES` | La misma del API |
| `PANEL_URL` | `<URL>` |
| `SITES_MEDIA_URL` | Base pública del bucket de imágenes de Supabase (las fotos son `<base>/media/<id>/<variante>.webp`); su origen se agrega a `img-src` del CSP |
| `TURNSTILE_SITE_KEY` | Clave **pública** de Turnstile (la misma del API); vacía = sin widget |
| `SITES_PREVIEW` | **No** se define en producción |

Las URLs de las *previews* de Vercel son otros dominios: ahí el origen no estará en `CORS_ALLOWED_ORIGINS` y la API rechazará las peticiones. Prueba en el dominio de producción.

## SEO que ya sale solo
Cada página de un sitio lleva `canonical`, `hreflang`, Open Graph/Twitter (título, descripción, imagen, URL) y datos estructurados JSON-LD (negocio u organización, sedes y, en cada ficha, el producto con precio y stock). `/sitemap.xml` lista los sitios publicados y `/s/<slug>/sitemap.xml` las páginas, la tienda y los productos de cada uno; `/robots.txt` veta `/api`, carritos, pedidos y la vista previa. Las páginas de seguimiento de pedido llevan `noindex`.

## 7. Producción
Al admin **no** se le crea por la web: se registra como una persona normal y tú le cambias el rol en la base.

1. Regístrate en `/registro` como cliente con tu correo.
2. En Supabase → **SQL Editor** busca tu usuario (el correo está cifrado, así que se busca por fecha) y cámbiale el rol:
   ```sql
   select id, "createdAt", "emailVerifiedAt", roles from "User" order by "createdAt" desc limit 5;
   update "User" set roles = array['CLIENT','ADMIN']::"Role"[] where id = 'EL-ID-DE-TU-USUARIO';
   ```
   Si aún no hay correo configurado y no te llega el código, verifícalo a mano (así el primer admin no depende del correo):
   ```sql
   update "User" set "emailVerifiedAt" = now() where id = 'EL-ID-DE-TU-USUARIO';
   ```
3. **Cierra sesión y vuelve a entrar** (el rol viaja en el token).
4. Activa la **verificación en dos pasos** (app autenticadora o huella) en `/seguridad/activar`: el panel de admin la exige.
5. Entra a **`/admin/ajustes`** (también hay un botón "Ajustes" en el inicio para admins). Ahí guardas la **API key de Resend**, el **correo remitente** y el **nombre**, y envías un correo de prueba.

**Qué manda sobre qué:** si hay una clave de Resend guardada en la plataforma, el correo sale por Resend; si no, por las variables `MAIL_*` del servidor. Todo lo guardado desde la pantalla va **cifrado** en la base (con tu `ENCRYPTION_KEY`). Guardar o quitar pide volver a confirmar el segundo factor (si pasaron más de 5 minutos).

## Límites de las funciones de Vercel que afectan a este proyecto
- **4,5 MB por petición** (cuerpo): la API acepta fotos de hasta 10 MB y hasta 10 por petición, así que una subida grande fallaría con 413. Para fotos reales hará falta reducirlas en el navegador o subir directo a Supabase con una URL firmada. La pantalla de publicar todavía no sube fotos (usa datos de ejemplo), por eso hoy no estorba.
- **Disco de solo lectura y efímero:** por eso las fotos van a Supabase Storage y no a disco.
- **Límites de uso, detector de abuso y caché en memoria** (`CACHE_DRIVER=memory`, el valor por defecto): cada instancia lleva sus propios contadores y se reinician con cada arranque en frío. Para que valgan entre instancias usa Redis (`CACHE_DRIVER=redis` y `REDIS_URL`, por ejemplo Upstash). Con Turnstile activo el riesgo de creación masiva de cuentas baja mucho.
- **Arranque en frío:** la primera petición tras un rato sin tráfico tarda más (Nest + Prisma).
- **Duración máxima 300 s, memoria 2 GB, paquete de 250 MB** en el plan Hobby.
- **Conexiones a la base:** usa el pooler (puerto 6543) y `connection_limit=1`; si no, cada instancia abre demasiadas.

## Si el primer despliegue falla
Casi siempre es uno de estos, y se ve en **Deployments → el despliegue → Logs**:
- **La API no arranca:** el registro dirá qué variable falta o es de desarrollo (`production-guard.ts` lo explica).
- **Prisma no encuentra su motor** (`Query engine library ... rhel-openssl-3.0.x`): agrega `binaryTargets = ["native", "rhel-openssl-3.0.x"]` al `generator client` de `apps/api/prisma/schema.prisma`.
- **404 en toda la API:** revisa que el servicio `api` esté detectado como NestJS y que `/api/health` responda.
- **Mapa en blanco:** el worker de MapLibre (`/maplibre/[file]`) lee archivos de `node_modules`; el build lo incluye, pero conviene abrir `/mapa` y comprobarlo.
