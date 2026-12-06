/**
 * /store-api/*: el unico camino de las islas de la tienda hacia el API (ver lib/store-proxy.ts). Solo en hosts de sitio.
 */
import type { APIRoute } from 'astro';
import { sitesEnv } from '../../config/env';
import { apiHost, requestTarget } from '../../lib/request-target';
import { isCrossSite, proxyStore } from '../../lib/store-proxy';

export const prerender = false;

const handler: APIRoute = async ({ request, params, clientAddress }) => {
  const env = sitesEnv();
  const rawHost = request.headers.get('host');
  const target = requestTarget(env.sitesBaseUrl, rawHost);
  const reply = (status: number, message: string) =>
    new Response(JSON.stringify({ statusCode: status, message }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (target.kind !== 'site') return reply(404, 'No encontrado');
  if (request.method !== 'GET' && isCrossSite(request.headers, rawHost)) return reply(403, 'Origen no permitido');
  const url = new URL(request.url);
  return proxyStore({
    env,
    host: apiHost(rawHost ?? ''),
    method: request.method,
    path: params.path ?? '',
    search: url.searchParams,
    headers: request.headers,
    body: request.body,
    visitorIp: clientAddress || null,
  });
};

export const GET = handler;
export const POST = handler;
