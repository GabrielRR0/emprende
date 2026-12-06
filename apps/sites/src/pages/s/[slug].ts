import type { APIRoute } from 'astro';
import { normalizeSlug, siteUrl, slugProblem } from '@app/shared';
import { sitesEnv } from '../../config/env';
import { CACHE } from '../../lib/http';
import { requestTarget } from '../../lib/request-target';

/**
 * mitienda.com/s/<slug> -> 301 a <slug>.mitienda.com (la direccion corta para compartir). Solo en el dominio raiz y
 * solo con un slug bien formado: no se arma una redireccion a cualquier cosa. No consulta si el sitio existe (el
 * subdominio responde 404 si no).
 */
export const GET: APIRoute = ({ params, request }) => {
  const env = sitesEnv();
  const slug = normalizeSlug(params.slug ?? '');
  const onRoot = requestTarget(env.sitesBaseUrl, request.headers.get('host')).kind === 'landing';
  if (!onRoot || slugProblem(slug) !== null) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': CACHE.MISSING } });
  }
  return new Response(null, { status: 301, headers: { Location: siteUrl(env.sitesBaseUrl, slug), 'Cache-Control': CACHE.REDIRECT } });
};
