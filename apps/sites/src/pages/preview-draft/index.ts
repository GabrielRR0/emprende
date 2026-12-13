import type { APIRoute } from 'astro';
import { sitesEnv } from '../../config/env';
import { DRAFT_MAX_BYTES, parseDraft, putDraft } from '../../lib/draft-store';
import { requestTarget } from '../../lib/request-target';

/**
 * POST /preview-draft  { id?: string, site: SiteData }  ->  { id }
 * El panel manda el sitio tal como lo esta editando; la pagina /preview-draft/<id>/... lo pinta con la plantilla real.
 * Solo con SITES_PREVIEW=1 y en el dominio raiz. CORS abierto a "*" porque no usa cookies ni credenciales y solo existe en desarrollo.
 */
export const prerender = false;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '600' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const enabled = (host: string | null) => sitesEnv().preview && requestTarget(sitesEnv().sitesBaseUrl, host).kind === 'landing';

export const OPTIONS: APIRoute = ({ request }) => (enabled(request.headers.get('host')) ? new Response(null, { status: 204, headers: CORS }) : json(404, { error: 'no disponible' }));

export const POST: APIRoute = async ({ request }) => {
  if (!enabled(request.headers.get('host'))) return json(404, { error: 'no disponible' });
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return json(415, { error: 'se espera JSON' });
  const text = await request.text();
  if (text.length > DRAFT_MAX_BYTES) return json(413, { error: 'borrador demasiado grande' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'JSON invalido' });
  }
  const input = body as { id?: unknown; site?: unknown } | null;
  const site = parseDraft(input?.site);
  if (!site) return json(422, { error: 'sitio invalido' });
  return json(200, { id: putDraft(site, typeof input?.id === 'string' ? input.id : null) });
};
