import type { SiteData, StoreItemDetail } from '@app/shared';
import type { SitesEnv } from '../config/env';

/** El API no respondio bien (caido, lento o respuesta rara): la pagina responde 503 y no se guarda en cache. */
export class SiteApiError extends Error {
  constructor(readonly reason: string) {
    super(`[sites] el API no entrego el sitio: ${reason}`);
  }
}

export const isSiteData = (value: unknown): value is SiteData => {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.slug === 'string' &&
    typeof v.origin === 'string' &&
    typeof v.name === 'string' &&
    typeof v.templateId === 'string' &&
    Array.isArray(v.locales) &&
    v.locales.includes('es') &&
    Array.isArray(v.pages) &&
    typeof v.badge === 'boolean'
  );
};

/**
 * Pide al API el sitio publicado de un host (GET /api/public/sites/resolve) con la clave del servidor de sitios.
 * null = no hay sitio visible ahi (404/400). Corta a los apiTimeoutMs para no dejar colgada la visita.
 */
export async function fetchSite(env: SitesEnv, host: string, fetcher: typeof fetch = fetch): Promise<SiteData | null> {
  const url = new URL('/api/public/sites/resolve', env.apiUrl);
  url.searchParams.set('host', host);
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: { accept: 'application/json', 'x-app-client': 'sites', 'x-app-key': env.sitesKey },
      signal: AbortSignal.timeout(env.apiTimeoutMs),
      redirect: 'error',
    });
  } catch (error) {
    throw new SiteApiError((error as Error).name === 'TimeoutError' ? 'tiempo agotado' : 'sin conexion');
  }
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new SiteApiError(`HTTP ${response.status}`);
  const body: unknown = await response.json().catch(() => null);
  if (!isSiteData(body)) throw new SiteApiError('respuesta con otra forma');
  return body;
}

/**
 * Un producto del catalogo publico de un host (GET /api/public/catalog/items/<slug>) para pintar la ficha en HTML.
 * null = no existe o no es visible (404); cualquier otra falla lanza SiteApiError (la pagina responde 503, sin cache).
 */
export async function fetchItem(env: SitesEnv, host: string, slug: string, fetcher: typeof fetch = fetch): Promise<StoreItemDetail | null> {
  const url = new URL(`/api/public/catalog/items/${encodeURIComponent(slug)}`, env.apiUrl);
  url.searchParams.set('host', host);
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: { accept: 'application/json', 'x-app-client': 'sites', 'x-app-key': env.sitesKey },
      signal: AbortSignal.timeout(env.apiTimeoutMs),
      redirect: 'error',
    });
  } catch (error) {
    throw new SiteApiError((error as Error).name === 'TimeoutError' ? 'tiempo agotado' : 'sin conexion');
  }
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new SiteApiError(`HTTP ${response.status}`);
  const body: unknown = await response.json().catch(() => null);
  const v = body as Record<string, unknown> | null;
  if (!v || typeof v.slug !== 'string' || typeof v.id !== 'string' || !Array.isArray(v.images) || !Array.isArray(v.variants)) throw new SiteApiError('respuesta con otra forma');
  return v as unknown as StoreItemDetail;
}
