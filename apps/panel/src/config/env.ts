/**
 * Unico lector de import.meta.env del panel. Vite solo expone VITE_*.
 *   VITE_API_URL          el API visto desde el navegador. Sin valor: en desarrollo http://localhost:3101 y en produccion
 *                         el MISMO dominio ('' -> /api/...), que es como se despliega en Vercel Services.
 *   VITE_APP_CLIENT_KEY   clave del cliente "web" (APP_CLIENT_KEY_WEB del API).
 *   VITE_ADMIN_API_PREFIX prefijo oculto de las rutas de admin (ADMIN_API_PREFIX del API).
 *   VITE_MAP_STYLE_URL / VITE_MAP_DETAIL_STYLE_URL   estilos del mapa (OpenFreeMap, sin clave; mismos que proyectoAlquiler).
 *   VITE_MAP_CENTER      "lat,lng,zoom" con que se abre el mapa si aun no hay un punto (por defecto Chile central).
 *   VITE_SITES_BASE_URL   dominio de los sitios, para mostrar la direccion de cada uno mientras se escribe el slug.
 *   VITE_TEMPLATE_PREVIEW 1 = vistas previas reales de plantillas (por defecto 1 en desarrollo y 0 en produccion).
 */
const read = (value: string | undefined): string | undefined => (value === undefined ? undefined : value.trim());

export const env = {
  apiUrl: (read(import.meta.env.VITE_API_URL) ?? (import.meta.env.PROD ? '' : 'http://localhost:3101')).replace(/\/$/, ''),
  appClientKey: read(import.meta.env.VITE_APP_CLIENT_KEY) ?? 'dev-web-client-key',
  adminApiPrefix: read(import.meta.env.VITE_ADMIN_API_PREFIX) ?? 'admin',
  mapStyleUrl: read(import.meta.env.VITE_MAP_STYLE_URL) ?? 'https://tiles.openfreemap.org/styles/positron',
  mapDetailStyleUrl: read(import.meta.env.VITE_MAP_DETAIL_STYLE_URL) ?? 'https://tiles.openfreemap.org/styles/liberty',
  mapCenter: read(import.meta.env.VITE_MAP_CENTER) ?? '-33.45,-70.66,10',
  sitesBaseUrl: read(import.meta.env.VITE_SITES_BASE_URL) ?? 'http://localhost:4321',
  /** Mostrar las plantillas reales (iframe a /preview de apps/sites). Solo donde sites corre con SITES_PREVIEW=1; si no, dibujos. */
  templatePreview: (read(import.meta.env.VITE_TEMPLATE_PREVIEW) ?? (import.meta.env.PROD ? '0' : '1')) === '1',
} as const;
