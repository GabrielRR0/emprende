import { describe, expect, it } from 'vitest';
import { loadSitesEnv } from '../src/config/env';
import { fetchSite, SiteApiError } from '../src/lib/site-api';

const env = { ...loadSitesEnv({}), apiUrl: 'http://api.test', sitesKey: 'clave', apiTimeoutMs: 50 };
const SITE = { slug: 'ana', origin: 'https://mitienda.com/s/ana', name: 'Ana', category: 'servicios', templateId: 't', theme: {}, locales: ['es'], pages: [], badge: true, version: 1, publishedAt: 'x' };
const json = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('fetchSite: el sitio publicado de un host', () => {
  it('llama al API con la clave del servidor de sitios y el host como parametro', async () => {
    let seen: { url: string; headers: Headers } | null = null;
    const fetcher = (async (url: URL, init: RequestInit) => {
      seen = { url: url.toString(), headers: new Headers(init.headers) };
      return new Response(JSON.stringify(SITE), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await fetchSite(env, 'ana.localhost', fetcher)).toMatchObject({ slug: 'ana' });
    expect(seen!.url).toBe('http://api.test/api/public/sites/resolve?host=ana.localhost');
    expect(seen!.headers.get('x-app-client')).toBe('sites');
    expect(seen!.headers.get('x-app-key')).toBe('clave');
  });

  it('404 y 400 = no hay sitio (null)', async () => {
    expect(await fetchSite(env, 'x', json(404, {}) as unknown as typeof fetch)).toBeNull();
    expect(await fetchSite(env, 'x', json(400, {}) as unknown as typeof fetch)).toBeNull();
  });

  it('500, respuesta con otra forma, sin conexion o lento = SiteApiError (la pagina responde 503)', async () => {
    await expect(fetchSite(env, 'x', json(500, {}) as unknown as typeof fetch)).rejects.toBeInstanceOf(SiteApiError);
    await expect(fetchSite(env, 'x', json(200, { slug: 'ana' }) as unknown as typeof fetch)).rejects.toThrow('otra forma');
    await expect(fetchSite(env, 'x', (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch)).rejects.toThrow('sin conexion');
    const slow = ((_url: URL, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))) as unknown as typeof fetch;
    await expect(fetchSite(env, 'x', slow)).rejects.toThrow('tiempo agotado');
  });
});

describe('entorno de apps/sites', () => {
  it('en desarrollo usa valores locales', () => expect(loadSitesEnv({})).toMatchObject({ apiUrl: 'http://localhost:3101', preview: false }));

  it('en produccion exige cada variable, https y sin vista previa', () => {
    const prod = { NODE_ENV: 'production', API_URL: 'https://api.x', SITES_BASE_URL: 'https://mitienda.site', APP_CLIENT_KEY_SITES: 'k', PANEL_URL: 'https://app.x' };
    expect(loadSitesEnv(prod).sitesBaseUrl).toBe('https://mitienda.site');
    expect(() => loadSitesEnv({ ...prod, APP_CLIENT_KEY_SITES: '' })).toThrow('APP_CLIENT_KEY_SITES');
    expect(() => loadSitesEnv({ ...prod, SITES_BASE_URL: 'http://mitienda.site' })).toThrow('https');
    expect(() => loadSitesEnv({ ...prod, SITES_PREVIEW: '1' })).toThrow('SITES_PREVIEW');
  });
});
