import { isRootHost, normalizeHost, slugFromHost, slugProblem } from '@app/shared';

/**
 * Que pide un Host:
 *   landing   el dominio raiz de los sitios (mitienda.com): landing, /s/<slug> y /preview
 *   site      <slug>.mitienda.com
 *   redirect  www.mitienda.com -> mitienda.com
 *   unknown   cualquier otro host (dominios propios llegan en la fase 5): 404
 */
export type RequestTarget = { kind: 'landing' } | { kind: 'site'; slug: string } | { kind: 'redirect'; location: string } | { kind: 'unknown' };

const HOST_PATTERN = /^[a-z0-9.-]{1,253}(:\d{1,5})?$/i;

export function requestTarget(sitesBaseUrl: string, rawHost: string | null): RequestTarget {
  const host = (rawHost ?? '').trim();
  if (!HOST_PATTERN.test(host)) return { kind: 'unknown' };
  if (isRootHost(sitesBaseUrl, host)) return { kind: 'landing' };
  const slug = slugFromHost(sitesBaseUrl, host);
  if (slug === 'www') return { kind: 'redirect', location: sitesBaseUrl };
  if (slug === null || slugProblem(slug) !== null) return { kind: 'unknown' };
  return { kind: 'site', slug };
}

/** Host normalizado (sin puerto) para pedirle el sitio al API. */
export const apiHost = (rawHost: string): string => normalizeHost(rawHost);
