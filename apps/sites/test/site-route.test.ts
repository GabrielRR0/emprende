import type { SiteData } from '@app/shared';
import { getTemplate } from '@app/templates/registry';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderContext } from '../src/lib/render-context';
import { canonicalRedirect, siteRequest } from '../src/lib/site-route';
import { storeApiHandler } from '../src/lib/store-api-handler';

const BASE = 'https://mitienda.com';

describe('siteRequest: que sitio pide una peticion (por subdominio o por ruta)', () => {
  it('la raiz es la landing; un sitio por ruta manda al API el host virtual <slug>.<host raiz> y la ruta interna sin /s/<slug>', () => {
    expect(siteRequest(BASE, 'mitienda.com', '/')).toEqual({ kind: 'landing' });
    expect(siteRequest(BASE, 'mitienda.com', '/s/yane')).toEqual({ kind: 'site', host: 'yane.mitienda.com', path: '/', viaPath: true });
    expect(siteRequest(BASE, 'mitienda.com', '/s/yane/en/tienda/carrito')).toEqual({ kind: 'site', host: 'yane.mitienda.com', path: '/en/tienda/carrito', viaPath: true });
    expect(siteRequest('http://localhost:4321', 'localhost:4321', '/s/yane/tienda')).toEqual({ kind: 'site', host: 'yane.localhost', path: '/tienda', viaPath: true });
  });

  it('un sitio por subdominio sigue igual (el host real, la ruta tal cual)', () => {
    expect(siteRequest(BASE, 'yane.mitienda.com', '/tienda')).toEqual({ kind: 'site', host: 'yane.mitienda.com', path: '/tienda', viaPath: false });
    expect(siteRequest(BASE, 'www.mitienda.com', '/')).toEqual({ kind: 'redirect', location: BASE });
  });

  it.each(['/s/Yane', '/s/ab', '/s/admin', '/s/-yane', '/s/ya_ne', '/s/', '/s', '/otra', '/tienda'])('en la raiz, %s no es un sitio (404): un slug mal formado, reservado o con mayusculas no abre nada', (path) => {
    expect(siteRequest(BASE, 'mitienda.com', path)).toEqual({ kind: 'missing' });
  });

  it('un host ajeno no abre nada, ni por subdominio ni por ruta', () => {
    expect(siteRequest(BASE, 'otro.com', '/s/yane')).toEqual({ kind: 'missing' });
    expect(siteRequest(BASE, 'yane.otro.com', '/')).toEqual({ kind: 'missing' });
  });
});

describe('canonicalRedirect: cada sitio tiene una sola direccion, la del modo que eligio el admin', () => {
  const PATH_MODE = 'https://mitienda.com/s/yane';
  const SUB_MODE = 'https://yane.mitienda.com';

  it('modo ruta: lo que llego por ruta no se mueve; lo que llego por subdominio va a la ruta, con su resto y su query', () => {
    expect(canonicalRedirect(PATH_MODE, true, '/tienda', '')).toBeNull();
    expect(canonicalRedirect(PATH_MODE, false, '/', '')).toBe('https://mitienda.com/s/yane');
    expect(canonicalRedirect(PATH_MODE, false, '/en/tienda', '?q=a')).toBe('https://mitienda.com/s/yane/en/tienda?q=a');
  });

  it('modo subdominio: lo que llego por subdominio no se mueve; lo que llego por ruta va al subdominio', () => {
    expect(canonicalRedirect(SUB_MODE, false, '/tienda', '')).toBeNull();
    expect(canonicalRedirect(SUB_MODE, true, '/', '')).toBe('https://yane.mitienda.com/');
    expect(canonicalRedirect(SUB_MODE, true, '/en/tienda/carrito', '?a=1')).toBe('https://yane.mitienda.com/en/tienda/carrito?a=1');
  });

  it('nunca arma un ciclo: seguir la redireccion deja la visita en la direccion canonica', () => {
    for (const origin of [PATH_MODE, SUB_MODE]) {
      for (const viaPath of [true, false]) {
        const moved = canonicalRedirect(origin, viaPath, '/en/tienda', '');
        if (moved === null) continue;
        const next = new URL(moved);
        const nowViaPath = next.pathname.startsWith('/s/');
        const inner = nowViaPath ? next.pathname.replace(/^\/s\/[^/]+/, '') || '/' : next.pathname;
        expect(canonicalRedirect(origin, nowViaPath, inner, '')).toBeNull();
      }
    }
  });
});

describe('plantillas en modo ruta: todos los enlaces llevan /s/<slug>', () => {
  const template = getTemplate('tienda-vitrina')!;
  const site: SiteData = {
    slug: 'yane', origin: 'https://mitienda.com/s/yane', name: 'Yane', category: 'tienda', templateId: 'tienda-vitrina',
    theme: { primary: '#000000', accent: '#ffffff', font: 'system' }, locales: ['es', 'en'],
    pages: [{ key: 'home', sections: [] }, { key: 'contacto', sections: [] }], currency: 'CLP',
    store: { templateId: 'tienda-vitrina', categories: [], featured: [], locations: [], deliveryZones: [] }, badge: true, version: 1, publishedAt: '2026-01-01T00:00:00Z',
  };
  const page = site.pages[0]!;
  const ctx = renderContext({ site, template, page, locale: 'es', origin: 'https://mitienda.com', basePath: '/s/yane', mediaBaseUrl: null, platformUrl: 'https://mitienda.com' });

  it('menu, tienda, carrito y pedido', () => {
    expect(ctx.nav.map((item) => item.href)).toEqual(['/s/yane', '/s/yane/contacto', '/s/yane/tienda']);
  });

  it('canonical y alternates absolutos con el prefijo (el mismo origen del dominio)', () => {
    expect(ctx.canonical).toBe('https://mitienda.com/s/yane');
    expect(ctx.alternates).toEqual([{ locale: 'es', href: 'https://mitienda.com/s/yane' }, { locale: 'en', href: 'https://mitienda.com/s/yane/en' }]);
  });

  it('la pagina de tienda ofrece las rutas con prefijo a las islas', () => {
    const shop = renderContext({ site, template, page, locale: 'en', origin: 'https://mitienda.com', basePath: '/s/yane', mediaBaseUrl: null, platformUrl: 'x', store: { route: { locale: 'en', pageKey: 'carrito', itemSlug: null, orderToken: null }, item: null, turnstileSiteKey: null } });
    expect(shop.store).toMatchObject({ catalogPath: '/s/yane/en/tienda', itemPath: '/s/yane/en/tienda/producto', cartPath: '/s/yane/en/tienda/carrito', orderPath: '/s/yane/en/pedido' });
    expect(shop.canonical).toBe('https://mitienda.com/s/yane/en/tienda/carrito');
  });
});

describe('/s/<slug>/store-api: el sitio sale solo de la ruta', () => {
  afterEach(() => vi.unstubAllGlobals());
  const call = (method: string, slug: string, path: string, init: { headers?: Record<string, string>; host?: string; query?: string } = {}) => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    const handler = storeApiHandler((params) => params.slug);
    const request = new Request(`http://localhost:4321/s/${slug}/store-api/${path}${init.query ?? ''}`, { method, headers: { host: init.host ?? 'localhost:4321', ...init.headers }, body: method === 'POST' ? '{}' : undefined });
    return handler({ request, params: { slug, path }, clientAddress: '203.0.113.7' } as never).then((res) => ({ res: res as Response, fetcher }));
  };

  it('un slug valido arma el host virtual y va al API con la clave del servidor', async () => {
    const { res, fetcher } = await call('GET', 'yane', 'catalog', { query: '?page=2' });
    expect(res.status).toBe(200);
    const [url] = fetcher.mock.calls[0] as unknown as [URL];
    expect(url.searchParams.get('host')).toBe('yane.localhost');
    expect(url.pathname).toBe('/api/public/catalog');
  });

  it('un ?host= del navegador no gana: el sitio es el de la ruta', async () => {
    const { fetcher } = await call('GET', 'yane', 'catalog', { query: '?host=otro.localhost' });
    const [url] = fetcher.mock.calls[0] as unknown as [URL];
    expect(url.searchParams.getAll('host')).toEqual(['yane.localhost']);
  });

  it.each(['Yane', 'ab', 'admin', '-yane'])('un slug %s mal formado o reservado da 404 sin tocar el API', async (slug) => {
    const { res, fetcher } = await call('GET', slug, 'catalog');
    expect(res.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('en un host que no es la raiz (sitio por subdominio o ajeno) la ruta /s/<slug>/store-api no existe', async () => {
    const { res, fetcher } = await call('GET', 'yane', 'catalog', { host: 'otro.com' });
    expect(res.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('anti-CSRF: un POST con Origin de otro sitio da 403 y uno del mismo host pasa', async () => {
    const bad = await call('POST', 'yane', 'orders', { headers: { origin: 'https://malo.com' } });
    expect(bad.res.status).toBe(403);
    expect(bad.fetcher).not.toHaveBeenCalled();
    const good = await call('POST', 'yane', 'orders', { headers: { origin: 'http://localhost:4321' } });
    expect(good.fetcher).toHaveBeenCalledTimes(1);
  });

  it('las rutas fuera de la lista siguen siendo 404 (no se abre el API entero)', async () => {
    const { res, fetcher } = await call('GET', 'yane', 'admin/users');
    expect(res.status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
