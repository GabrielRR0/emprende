/**
 * Unico lector del entorno de apps/sites (solo servidor: nada de esto llega al navegador).
 *   API_URL               donde vive el API (server a server).
 *   SITES_BASE_URL        dominio de los sitios: <slug>.<host>. El mismo valor que usa el API.
 *   APP_CLIENT_KEY_SITES  clave del cliente "sites" en el API (sin limite por IP, solo rutas @SitesServer()).
 *   SITES_PREVIEW=1       activa /preview (galeria de plantillas con sus fixtures). Nunca en produccion.
 *   SITES_MEDIA_URL       base publica del almacenamiento de imagenes; las fotos son <base>/media/<id>/<variante>.webp
 *                         (en local: http://localhost:3101/uploads). Su origen se suma a img-src del CSP.
 *   TURNSTILE_SITE_KEY    clave PUBLICA de Cloudflare Turnstile para los formularios de la tienda (pedido, pago); vacia = sin widget.
 *   PANEL_URL             panel del emprendedor (enlace de la landing).
 */
export interface SitesEnv {
  apiUrl: string;
  sitesBaseUrl: string;
  sitesKey: string;
  preview: boolean;
  mediaBaseUrl: string | null;
  /** Clave publica de Turnstile (la misma TURNSTILE_SITE_KEY del API); null = sin verificacion humana en los formularios. */
  turnstileSiteKey: string | null;
  panelUrl: string;
  apiTimeoutMs: number;
}

const DEV_DEFAULTS = {
  API_URL: 'http://localhost:3101',
  SITES_BASE_URL: 'http://localhost:4321',
  APP_CLIENT_KEY_SITES: 'dev-sites-client-key',
  PANEL_URL: 'http://localhost:5173',
};

const asUrl = (name: string, value: string): string => {
  try {
    return new URL(value).toString().replace(/\/$/, '');
  } catch {
    throw new Error(`[sites] ${name} no es una URL valida`);
  }
};

/** Lee y valida el entorno. En produccion no hay valores por defecto: falta uno y el servidor no arranca a medias. */
export function loadSitesEnv(source: Record<string, string | undefined> = process.env): SitesEnv {
  const production = source.NODE_ENV === 'production';
  const read = (name: keyof typeof DEV_DEFAULTS): string => {
    const value = source[name]?.trim();
    if (value) return value;
    if (production) throw new Error(`[sites] falta ${name} en produccion`);
    return DEV_DEFAULTS[name];
  };
  const env: SitesEnv = {
    apiUrl: asUrl('API_URL', read('API_URL')),
    sitesBaseUrl: asUrl('SITES_BASE_URL', read('SITES_BASE_URL')),
    sitesKey: read('APP_CLIENT_KEY_SITES'),
    preview: source.SITES_PREVIEW === '1',
    mediaBaseUrl: source.SITES_MEDIA_URL?.trim() ? asUrl('SITES_MEDIA_URL', source.SITES_MEDIA_URL.trim()) : null,
    turnstileSiteKey: source.TURNSTILE_SITE_KEY?.trim() || null,
    panelUrl: asUrl('PANEL_URL', read('PANEL_URL')),
    apiTimeoutMs: 4000,
  };
  if (production && env.preview) throw new Error('[sites] SITES_PREVIEW no se permite en produccion');
  if (production && !env.sitesBaseUrl.startsWith('https://')) throw new Error('[sites] SITES_BASE_URL debe ser https en produccion');
  return env;
}

let cached: SitesEnv | null = null;
/** El entorno de este proceso (se valida una vez). */
export const sitesEnv = (): SitesEnv => (cached ??= loadSitesEnv());
