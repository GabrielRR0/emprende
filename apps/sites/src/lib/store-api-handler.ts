import type { APIRoute } from 'astro';
import { normalizeSlug, slugProblem, virtualSiteHost } from '@app/shared';
import { sitesEnv } from '../config/env';
import { apiHost, requestTarget } from './request-target';
import { isCrossSite, proxyStore } from './store-proxy';

const reply = (status: number, message: string) =>
  new Response(JSON.stringify({ statusCode: status, message }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * /store-api/* (sitio por subdominio) y /s/<slug>/store-api/* (sitio por ruta): el unico camino de las islas de la tienda
 * hacia el API. El sitio sale SOLO del host o de la ruta (validada), nunca del cuerpo ni de la query del navegador.
 * `routeSlug` viene del segmento /s/<slug> de la ruta: undefined = sitio por subdominio.
 */
export const storeApiHandler = (routeSlug: (params: Record<string, string | undefined>) => string | undefined): APIRoute => async ({ request, params, clientAddress }) => {
  const env = sitesEnv();
  const rawHost = request.headers.get('host');
  const target = requestTarget(env.sitesBaseUrl, rawHost);
  const slug = routeSlug(params);
  let host: string | null = null;
  if (slug === undefined) host = target.kind === 'site' ? apiHost(rawHost ?? '') : null;
  else if (target.kind === 'landing' && slug === normalizeSlug(slug) && slugProblem(slug) === null) host = virtualSiteHost(env.sitesBaseUrl, slug);
  if (host === null) return reply(404, 'No encontrado');
  if (request.method !== 'GET' && isCrossSite(request.headers, rawHost)) return reply(403, 'Origen no permitido');
  return proxyStore({
    env,
    host,
    method: request.method,
    path: params.path ?? '',
    search: new URL(request.url).searchParams,
    headers: request.headers,
    body: request.body,
    visitorIp: clientAddress || null,
  });
};
