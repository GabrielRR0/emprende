import type { SitesEnv } from '../config/env';

/**
 * /store-api/<ruta>: las islas de la tienda hablan solo con su mismo origen y este archivo reenvia al API con la clave del
 * servidor de sitios, el host real (de ahi sale el sitio: nunca de algo que mande el navegador) y la IP del visitante.
 * Solo pasan las rutas y metodos de la lista; todo lo demas es 404/405 sin tocar el API.
 */
const TOKEN = '[A-Za-z0-9_-]{32,96}';
const SLUG = '[a-z0-9][a-z0-9-]{0,79}';
const ROUTES: Array<{ method: 'GET' | 'POST'; pattern: RegExp; query: readonly string[] }> = [
  { method: 'GET', pattern: /^catalog$/, query: ['page', 'category', 'kind', 'q'] },
  { method: 'GET', pattern: new RegExp(`^catalog/items/${SLUG}$`), query: [] },
  { method: 'POST', pattern: /^delivery\/quote$/, query: [] },
  { method: 'POST', pattern: /^orders$/, query: [] },
  { method: 'GET', pattern: new RegExp(`^orders/${TOKEN}$`), query: [] },
  { method: 'POST', pattern: new RegExp(`^orders/${TOKEN}/cancel$`), query: [] },
  { method: 'POST', pattern: new RegExp(`^payments/${TOKEN}$`), query: [] },
  { method: 'POST', pattern: /^leads$/, query: [] },
];

/** Cabecera con la IP real del visitante (el API solo la acepta del cliente `sites`). */
const VISITOR_IP_HEADER = 'x-visitor-ip';

/** Tope del cuerpo que se reenvia (el comprobante de pago es la unica subida: 4 MB + el resto del formulario). */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
const FORWARD_REQUEST_HEADERS = ['content-type', 'x-turnstile-token', 'accept-language'] as const;
const FORWARD_RESPONSE_HEADERS = ['content-type', 'retry-after'] as const;

export interface ProxyInput {
  env: SitesEnv;
  /** Host normalizado del sitio (sin puerto). */
  host: string;
  method: string;
  /** Lo que sigue a /store-api/. */
  path: string;
  search: URLSearchParams;
  headers: Headers;
  body: ReadableStream<Uint8Array> | null;
  visitorIp: string | null;
}

const json = (status: number, message: string, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify({ statusCode: status, message }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

/** Una peticion de otro sitio web (CSRF): Origin que no es este host, o el navegador dice que viene de fuera. */
export function isCrossSite(headers: Headers, rawHost: string | null): boolean {
  const fetchSite = headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return true;
  const origin = headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== rawHost;
  } catch {
    return true;
  }
}

/** Lee el cuerpo con tope real (no solo Content-Length, que se puede mentir). null = se paso del tope. */
async function readBody(stream: ReadableStream<Uint8Array> | null): Promise<Uint8Array | null | undefined> {
  if (!stream) return undefined;
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export async function proxyStore(input: ProxyInput, fetcher: typeof fetch = fetch): Promise<Response> {
  const { env, host, method, path, search, headers, visitorIp } = input;
  const matches = ROUTES.filter((route) => route.pattern.test(path));
  if (matches.length === 0) return json(404, 'No encontrado');
  const route = matches.find((candidate) => candidate.method === method);
  if (!route) return json(405, 'Metodo no permitido', { allow: matches.map((m) => m.method).join(', ') });
  const declared = Number(headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) return json(413, 'El envio es demasiado grande');
  const body = method === 'POST' ? await readBody(input.body) : undefined;
  if (body === null) return json(413, 'El envio es demasiado grande');

  const url = new URL(`/api/public/${path}`, env.apiUrl);
  for (const key of route.query) {
    const value = search.get(key);
    if (value !== null) url.searchParams.set(key, value.slice(0, 200));
  }
  // El sitio lo fija el host de la peticion; un ?host= del navegador ya no esta entre los permitidos.
  url.searchParams.set('host', host);

  const forward: Record<string, string> = { accept: 'application/json', 'x-app-client': 'sites', 'x-app-key': env.sitesKey };
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = headers.get(name);
    if (value) forward[name] = value;
  }
  if (visitorIp) forward[VISITOR_IP_HEADER] = visitorIp;

  let response: Response;
  try {
    response = await fetcher(url, { method, headers: forward, body, signal: AbortSignal.timeout(env.apiTimeoutMs * 3), redirect: 'error' });
  } catch (error) {
    return json((error as Error).name === 'TimeoutError' ? 504 : 502, 'La tienda no responde, intenta de nuevo');
  }
  const out = new Headers({ 'cache-control': 'no-store' });
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = response.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(response.status === 204 ? null : response.body, { status: response.status, headers: out });
}
