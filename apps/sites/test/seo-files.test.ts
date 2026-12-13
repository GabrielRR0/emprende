import type { SiteData } from '@app/shared';
import { describe, expect, it } from 'vitest';
import type { SitesEnv } from '../src/config/env';
import { fetchItemSlugs, fetchSitemapSites, platformRobots, siteRobots, siteSitemapUrls, sitemapIndexXml, urlsetXml } from '../src/lib/seo-files';

const env = { apiUrl: 'https://api.x.app', sitesKey: 'k', apiTimeoutMs: 1000 } as SitesEnv;
const site = (origin: string, extra: Partial<SiteData> = {}) =>
  ({ slug: 'yane', origin, locales: ['es', 'en'], pages: [{ key: 'home', sections: [] }, { key: 'about', sections: [] }], store: null, publishedAt: '2026-01-01T00:00:00.000Z', ...extra }) as unknown as SiteData;
const json = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

describe('sitemap.xml y robots.txt', () => {
  it('modo ruta: cada pagina y cada idioma con el prefijo /s/<slug> y sus hreflang; sin carrito ni pedidos', () => {
    const urls = siteSitemapUrls(site('https://x.app/s/yane', { store: {} as SiteData['store'] }), ['torta']);
    const locs = urls.map((url) => url.loc);
    expect(locs).toContain('https://x.app/s/yane');
    expect(locs).toContain('https://x.app/s/yane/en');
    expect(locs).toContain('https://x.app/s/yane/about');
    expect(locs).toContain('https://x.app/s/yane/tienda');
    expect(locs).toContain('https://x.app/s/yane/tienda/producto/torta');
    expect(locs.some((loc) => /carrito|pedido/.test(loc))).toBe(false);
    expect(urlsetXml(urls)).toContain('hreflang="en" href="https://x.app/s/yane/en"');
  });

  it('modo subdominio: sin prefijo', () => {
    expect(siteSitemapUrls(site('https://yane.x.app'), []).map((url) => url.loc)).toContain('https://yane.x.app');
  });

  it('un texto con caracteres de XML se escapa (un slug o nombre no puede romper el archivo)', () => {
    const xml = urlsetXml([{ loc: 'https://x.app/a?b=1&c="2"<x>' }]);
    expect(xml).toContain('a?b=1&amp;c=&quot;2&quot;&lt;x&gt;');
    expect(sitemapIndexXml([{ loc: 'https://x.app/s/a/sitemap.xml', lastmod: '2026-01-01' }])).toContain('<sitemapindex');
  });

  it('robots: la plataforma veta /api, pedidos, carrito y store-api, y anuncia su sitemap', () => {
    const robots = platformRobots('https://x.app/');
    for (const line of ['Disallow: /api/', 'Disallow: /s/*/pedido/', 'Disallow: /s/*/store-api/', 'Disallow: /s/*/tienda/carrito', 'Sitemap: https://x.app/sitemap.xml']) expect(robots).toContain(line);
    expect(siteRobots('https://yane.x.app')).toContain('Sitemap: https://yane.x.app/sitemap.xml');
  });

  it('el API caido o con otra forma no rompe: lista vacia; el catalogo se recorre por paginas y corta en pageCount', async () => {
    expect(await fetchSitemapSites(env, (async () => { throw new Error('caido'); }) as unknown as typeof fetch)).toEqual([]);
    expect(await fetchSitemapSites(env, json({ no: 'lista' }))).toEqual([]);
    expect(await fetchSitemapSites(env, json([{ slug: 'a', origin: 'https://x.app/s/a', updatedAt: 'z' }, { slug: 3 }]))).toEqual([{ slug: 'a', origin: 'https://x.app/s/a', updatedAt: 'z' }]);
    let calls = 0;
    const pages = (async () => ({ ok: true, json: async () => ({ items: [{ slug: `p${++calls}` }], pageCount: 2 }) })) as unknown as typeof fetch;
    expect(await fetchItemSlugs(env, 'yane.x.app', pages)).toEqual(['p1', 'p2']);
  });
});
