import { describe, expect, it, vi } from 'vitest';
import { loadSitesEnv } from '../src/config/env';
import { fetchItem, SiteApiError } from '../src/lib/site-api';
import { parseStorePath, storePagePath, storePaths } from '../src/lib/store-routes';
import { isCrossSite, MAX_BODY_BYTES, proxyStore } from '../src/lib/store-proxy';
import { STORE_PERMISSIONS_POLICY, SECURITY_HEADERS } from '../src/lib/http';

const TOKEN = 'a'.repeat(43);
const env = { ...loadSitesEnv({}), sitesKey: 'clave-del-servidor', apiUrl: 'http://api.test' };

describe('rutas de la tienda', () => {
  it('catalogo, ficha, carrito y pedido, en espanol y en ingles', () => {
    expect(parseStorePath('/tienda')).toEqual({ locale: 'es', pageKey: 'catalogo', itemSlug: null, orderToken: null });
    expect(parseStorePath('/en/tienda/carrito')).toEqual({ locale: 'en', pageKey: 'carrito', itemSlug: null, orderToken: null });
    expect(parseStorePath('/tienda/producto/torta-1')).toMatchObject({ pageKey: 'producto', itemSlug: 'torta-1' });
    expect(parseStorePath(`/en/pedido/${TOKEN}`)).toMatchObject({ locale: 'en', pageKey: 'carrito', orderToken: TOKEN });
  });

  it('lo que no tiene esa forma no es una ruta de la tienda', () => {
    for (const path of ['/', '/tienda/otra', '/tienda/producto', '/tienda/producto/A B', '/tienda/producto/../x', '/pedido', '/pedido/corto', `/pedido/${TOKEN}/mas`, '/es/tienda', '/tienda/carrito/x']) {
      expect(parseStorePath(path), path).toBeNull();
    }
  });

  it('cada pagina tiene una sola direccion y se arma igual a como se lee', () => {
    for (const path of ['/tienda', '/en/tienda/carrito', '/tienda/producto/torta-1', `/pedido/${TOKEN}`]) {
      const route = parseStorePath(path)!;
      expect(storePagePath(route.locale, route)).toBe(path);
    }
    expect(storePaths('en', '/preview/x').catalog).toBe('/preview/x/en/tienda');
  });
});

describe('/store-api (proxy hacia el API)', () => {
  const base = { env, host: 'ana.localhost', search: new URLSearchParams(), headers: new Headers(), body: null, visitorIp: '203.0.113.7' };
  const ok = () => vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'a=b', 'x-secreto': '1' } }));

  it('reenvia con la clave del servidor, el host real y la IP del visitante', async () => {
    const fetcher = ok();
    const res = await proxyStore({ ...base, method: 'GET', path: 'catalog', search: new URLSearchParams('page=2&q=torta') }, fetcher as never);
    const [url, init] = fetcher.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe('http://api.test/api/public/catalog?page=2&q=torta&host=ana.localhost');
    expect(init.headers).toMatchObject({ 'x-app-client': 'sites', 'x-app-key': 'clave-del-servidor', 'x-visitor-ip': '203.0.113.7' });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.has('set-cookie')).toBe(false);
    expect(res.headers.has('x-secreto')).toBe(false);
  });

  it('un ?host= o ?siteId= del navegador no llega al API: el sitio sale del host de la peticion', async () => {
    const fetcher = ok();
    await proxyStore({ ...base, method: 'GET', path: 'catalog', search: new URLSearchParams('host=otra.localhost&siteId=1&page=1') }, fetcher as never);
    const url = (fetcher.mock.calls[0] as unknown as [URL])[0];
    expect(url.searchParams.getAll('host')).toEqual(['ana.localhost']);
    expect(url.searchParams.has('siteId')).toBe(false);
  });

  it('rutas fuera de la lista: 404; metodo equivocado: 405; ninguna toca el API', async () => {
    const fetcher = ok();
    for (const path of ['sites/resolve', 'catalog/items', '../admin', 'orders/corto', 'media/x']) {
      expect((await proxyStore({ ...base, method: 'GET', path }, fetcher as never)).status, path).toBe(404);
    }
    expect((await proxyStore({ ...base, method: 'POST', path: 'catalog' }, fetcher as never)).status).toBe(405);
    expect((await proxyStore({ ...base, method: 'GET', path: 'orders' }, fetcher as never)).status).toBe(405);
    expect((await proxyStore({ ...base, method: 'POST', path: `orders/${TOKEN}` }, fetcher as never)).status).toBe(405);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('pasa el token de Turnstile y el cuerpo del pedido; no pasa otras cabeceras del navegador', async () => {
    const fetcher = ok();
    const headers = new Headers({ 'content-type': 'application/json', 'x-turnstile-token': 'tok', cookie: 'x=1', authorization: 'Bearer robado', 'x-app-key': 'falsa', 'x-visitor-ip': '1.1.1.1' });
    await proxyStore({ ...base, method: 'POST', path: 'orders', headers, body: new Blob(['{"a":1}']).stream() }, fetcher as never);
    const init = (fetcher.mock.calls[0] as unknown as [URL, RequestInit])[1];
    expect(init.headers).toMatchObject({ 'x-turnstile-token': 'tok', 'x-app-key': 'clave-del-servidor', 'x-visitor-ip': '203.0.113.7' });
    expect(Object.keys(init.headers as object)).not.toContain('cookie');
    expect(Object.keys(init.headers as object)).not.toContain('authorization');
    expect(new TextDecoder().decode(init.body as Uint8Array)).toBe('{"a":1}');
  });

  it('un cuerpo mas grande que el tope se corta (aunque Content-Length mienta) y no llega al API', async () => {
    const fetcher = ok();
    const big = new Blob([new Uint8Array(MAX_BODY_BYTES + 1)]).stream();
    expect((await proxyStore({ ...base, method: 'POST', path: `payments/${TOKEN}`, headers: new Headers({ 'content-length': '10' }), body: big }, fetcher as never)).status).toBe(413);
    expect((await proxyStore({ ...base, method: 'POST', path: `payments/${TOKEN}`, headers: new Headers({ 'content-length': String(MAX_BODY_BYTES + 1) }), body: null }, fetcher as never)).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('el API caido o lento da 502/504 y no deja pasar el error crudo; los errores del API pasan tal cual', async () => {
    const down = vi.fn(async () => { throw new TypeError('fetch failed'); });
    const slow = vi.fn(async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); });
    expect((await proxyStore({ ...base, method: 'GET', path: 'catalog' }, down as never)).status).toBe(502);
    expect((await proxyStore({ ...base, method: 'GET', path: 'catalog' }, slow as never)).status).toBe(504);
    const conflict = vi.fn(async () => new Response('{"code":"OUT_OF_STOCK"}', { status: 409, headers: { 'content-type': 'application/json' } }));
    const res = await proxyStore({ ...base, method: 'POST', path: 'orders' }, conflict as never);
    expect([res.status, await res.json()]).toEqual([409, { code: 'OUT_OF_STOCK' }]);
  });

  it('una peticion de otro sitio web (CSRF) se detecta por Origin y por Sec-Fetch-Site', () => {
    expect(isCrossSite(new Headers({ origin: 'https://ana.mitienda.site' }), 'ana.mitienda.site')).toBe(false);
    expect(isCrossSite(new Headers({ origin: 'https://malo.com' }), 'ana.mitienda.site')).toBe(true);
    expect(isCrossSite(new Headers({ origin: 'null' }), 'ana.mitienda.site')).toBe(true);
    expect(isCrossSite(new Headers({ 'sec-fetch-site': 'cross-site' }), 'ana.mitienda.site')).toBe(true);
    expect(isCrossSite(new Headers({ 'sec-fetch-site': 'same-origin' }), 'ana.mitienda.site')).toBe(false);
    expect(isCrossSite(new Headers(), 'ana.mitienda.site')).toBe(false);
  });
});

describe('ficha de producto desde el API', () => {
  const detail = { id: 'x', slug: 'torta-1', images: [], variants: [] };
  it('404 = no existe; otra falla = SiteApiError (la pagina da 503 sin cache); forma rara tambien', async () => {
    const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as never;
    expect(await fetchItem(env, 'a.localhost', 'torta-1', reply(200, detail))).toMatchObject({ slug: 'torta-1' });
    expect(await fetchItem(env, 'a.localhost', 'nada', reply(404, {}))).toBeNull();
    await expect(fetchItem(env, 'a.localhost', 'x', reply(500, {}))).rejects.toBeInstanceOf(SiteApiError);
    await expect(fetchItem(env, 'a.localhost', 'x', reply(200, { slug: 1 }))).rejects.toBeInstanceOf(SiteApiError);
  });
});

describe('cabeceras de la tienda', () => {
  it('solo la tienda permite la ubicacion (y solo para su propio origen); el resto del sitio la prohibe', () => {
    expect(SECURITY_HEADERS['Permissions-Policy']).toContain('geolocation=()');
    expect(STORE_PERMISSIONS_POLICY).toContain('geolocation=(self)');
    expect(STORE_PERMISSIONS_POLICY).toContain('camera=()');
  });

  it('la clave publica de Turnstile sale del entorno y vacia es null', () => {
    expect(loadSitesEnv({ TURNSTILE_SITE_KEY: ' 0x4AAA ' }).turnstileSiteKey).toBe('0x4AAA');
    expect(loadSitesEnv({}).turnstileSiteKey).toBeNull();
  });
});
