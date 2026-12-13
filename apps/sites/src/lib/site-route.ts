import { normalizeSlug, parseSiteRoute, slugProblem, virtualSiteHost } from '@app/shared';
import { apiHost, requestTarget } from './request-target';

/**
 * Que sitio pide una peticion y con que ruta interna (la que entienden las plantillas):
 *   landing  la portada de la plataforma
 *   site     un sitio: por subdominio (<slug>.mitienda.com/...) o por ruta (mitienda.com/s/<slug>/...). `host` es lo que se le
 *            manda al API: en modo ruta es el host virtual <slug>.<host raiz>, asi el API no sabe como llego la visita.
 *   redirect www -> dominio raiz
 *   missing  una direccion que no es de nadie (404)
 */
export type SiteRequest =
  | { kind: 'landing' }
  | { kind: 'site'; host: string; path: string; viaPath: boolean }
  | { kind: 'redirect'; location: string }
  | { kind: 'missing' };

export function siteRequest(sitesBaseUrl: string, rawHost: string | null, pathname: string): SiteRequest {
  const target = requestTarget(sitesBaseUrl, rawHost);
  if (target.kind === 'redirect') return target;
  if (target.kind === 'unknown') return { kind: 'missing' };
  if (target.kind === 'site') return { kind: 'site', host: apiHost(rawHost ?? ''), path: pathname, viaPath: false };
  const route = parseSiteRoute(pathname);
  if (!route) return pathname === '/' ? { kind: 'landing' } : { kind: 'missing' };
  // Un slug mal formado, reservado o con mayusculas no es un sitio: cada sitio tiene UNA sola direccion por ruta.
  if (route.slug !== normalizeSlug(route.slug) || slugProblem(route.slug) !== null) return { kind: 'missing' };
  return { kind: 'site', host: virtualSiteHost(sitesBaseUrl, route.slug), path: route.rest, viaPath: true };
}

/**
 * Si la visita llego por una direccion que no es la del modo actual del admin, a donde mandarla (301); si no, null.
 * Se decide por el MODO (ruta o subdominio), no comparando cadenas de host: asi un proxy o un puerto distinto nunca
 * arma un ciclo de redirecciones. `origin` es SiteData.origin: la direccion canonica que calculo el API.
 */
export function canonicalRedirect(origin: string, viaPath: boolean, path: string, search: string): string | null {
  const modeIsPath = new URL(origin).pathname !== '/';
  if (viaPath === modeIsPath) return null;
  if (viaPath) return `${origin}${path}${search}`;
  return `${origin}${path === '/' ? '' : path}${search}`;
}
