# @app/sites

Servidor de los sitios públicos (Astro SSR). Un solo despliegue atiende a todos los sitios: el sitio sale del `Host`.

| Host / ruta | Qué responde |
|---|---|
| `<slug>.<SITES_BASE_URL>/...` | la página del sitio publicado (`/` y `/<pagina>` en español, `/en` y `/en/<pagina>` en inglés) |
| `<SITES_BASE_URL>/` | la landing de la plataforma |
| `<SITES_BASE_URL>/s/<slug>/...` | el mismo sitio abierto **por ruta** (modo `path`, el de por defecto; funciona en vercel.app). Con el modo `subdomain`, 301 a `<slug>.<SITES_BASE_URL>/...` |
| `www.<SITES_BASE_URL>` | 301 al dominio raíz |
| `<SITES_BASE_URL>/preview[/<id>]` | galería y vista previa de plantillas, solo con `SITES_PREVIEW=1` (nunca en producción); solo el panel (`PANEL_URL`) puede enmarcarla en un iframe, los sitios de clientes nunca |
| `<slug>.<SITES_BASE_URL>/tienda`, `/tienda/producto/<slug>`, `/tienda/carrito`, `/pedido/<token>` (y `/en/...`) | la tienda del sitio, solo si tiene tienda (si no, 404). La pinta su plantilla de tienda |
| `<slug>.<SITES_BASE_URL>/store-api/*` y `<SITES_BASE_URL>/s/<slug>/store-api/*` | proxy hacia el API para las islas de la tienda (ver abajo) |
| cualquier otro host | 404 (los dominios propios llegan en la fase 5) |

## Modo de direcciones (ruta o subdominio)

Lo elige el super admin en *Ajustes* (`sites.addressMode`, por defecto `path`) y rige sin redesplegar. El API lo aplica y entrega la
dirección canónica en `SiteData.origin`; apps/sites decide con ella: si la visita llegó por la otra dirección, 301 a la buena
(se compara el *modo*, no el host, así no hay ciclos). En modo ruta se le manda al API el host virtual `<slug>.<host raíz>`
(`virtualSiteHost`) y las plantillas reciben `basePath = /s/<slug>`; las islas de la tienda llaman a `/s/<slug>/store-api`
(`storeApiBase` en store-kit). Con el modo `subdomain` hace falta un dominio con comodín `*.<dominio>` apuntando a Vercel.
El cambio rige al instante en el API; las páginas ya guardadas en el CDN se renuevan al vencer su caché.

## Cómo se arma una página

1. `src/lib/site-route.ts` (sobre `request-target.ts`) decide qué pide el `Host` o la ruta `/s/<slug>` (nunca algo que mande el navegador).
2. `src/lib/site-api.ts` pide el sitio al API (`GET /api/public/sites/resolve`) con la clave del cliente `sites`
   (sin límite por IP; solo puede usar esa ruta). Corta a los 4 s.
3. `src/lib/render-context.ts` elige página e idioma (solo los activos del sitio) y arma el contexto: menú, hreflang,
   canonical (el origen del modo vigente) y traductor.
4. La plantilla (`@app/templates/registry`) pinta la página. Sin JavaScript.

| Caso | Estado | Cache-Control |
|---|---|---|
| página o landing | 200 | `s-maxage=60, stale-while-revalidate=86400` (un cambio publicado se ve en ~1 minuto) |
| no existe, borrador, suspendido o idioma inactivo | 404 | `s-maxage=30` |
| el API falló o la plantilla no está en el despliegue | 503 + `Retry-After` | `no-store` |
| vista previa | 200/404 | `no-store` |

## Tienda y `/store-api`

- Las rutas de la tienda las lee `src/lib/store-routes.ts`; la ficha del producto se pide al API en el servidor
  (`fetchItem`) para ir en HTML. El menú es el del sitio con "Tienda" al final; el resto lo ponen las islas de
  `@app/store-kit/vue` (`client:visible`).
- **El navegador nunca llama al API.** Las islas llaman a `/store-api/*` (mismo origen) y `src/lib/store-proxy.ts` reenvía
  con la clave del servidor, el host real (de ahí sale el sitio; un `?host=` del navegador se ignora), la IP del
  visitante (`x-visitor-ip`) y el token de Turnstile. Solo pasan las rutas y métodos de su lista (otras: 404/405), el
  cuerpo tiene tope de 5 MB leído de verdad, una petición de otro origen (POST) da 403 y no se devuelven cookies.
- `/pedido/<token>` no se indexa, no anuncia otros idiomas y responde `no-store`. Catálogo, ficha y carrito usan el cache
  normal de las páginas.
- Solo las páginas de la tienda llevan `Permissions-Policy: geolocation=(self)` (para calcular la entrega con la
  ubicación del comprador); el resto del sitio la prohíbe.
- CSP: el script y el iframe de Turnstile (`https://challenges.cloudflare.com`) están permitidos; las fotos, desde
  `SITES_MEDIA_URL`; y el mapa de la entrega (map-kit) usa teselas y glifos de `tiles.openfreemap.org`, el buscador
  `nominatim.openstreetmap.org` y los workers `blob:` de MapLibre, nada más. `TURNSTILE_SITE_KEY` (clave pública) activa el widget en el pedido y el reporte de pago.
- En `/preview/<id>` las plantillas de tienda se ven sin productos (no hay API detrás); la ficha usa un producto de ejemplo.

## Seguridad

- CSP con hashes de cada script y estilo (`security.csp` de Astro, en cabecera) + `frame-ancestors 'none'` que suma
  `src/middleware.ts`; los colores del sitio van en un `<style>` con su hash (sin estilos en línea).
- `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP y HSTS (con https).
- Sin cookies: el middleware borra cualquier `Set-Cookie` (una respuesta del CDN nunca lleva una).
- El contenido del cliente pasa por `_compartido/ui` (ver `templates/README.md`).

## Entorno

Ver `src/config/env.ts` (único lector) y `docs/DESPLIEGUE.md`. En desarrollo no hace falta nada: usa el API en
`http://localhost:3101` y los sitios en `http://<slug>.localhost:4321`.

## Comandos

`pnpm dev:sites`, `pnpm templates`, `pnpm template:dev <id>`, `pnpm test:sites`, `pnpm --filter @app/sites build`.
