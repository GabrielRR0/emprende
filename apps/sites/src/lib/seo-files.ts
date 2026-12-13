import { sitePagePath, type Locale, type SiteData } from '@app/shared';
import type { SitesEnv } from '../config/env';
import { storePaths } from './store-routes';

/** Una direccion del sitemap con sus versiones en otros idiomas (hreflang). */
export interface SitemapUrl {
  loc: string;
  lastmod?: string;
  alternates?: Array<{ locale: Locale; href: string }>;
}

/** Tope de productos en el sitemap de un sitio (paginas del catalogo publico que se recorren). */
export const SITEMAP_ITEM_PAGES = 10;

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** <urlset> con hreflang: cada pagina dice en que otros idiomas existe. */
export function urlsetXml(urls: SitemapUrl[]): string {
  const body = urls
    .map((url) => {
      const links = (url.alternates ?? []).length > 1 ? url.alternates!.map((alt) => `<xhtml:link rel="alternate" hreflang="${alt.locale}" href="${escapeXml(alt.href)}"/>`).join('') : '';
      return `<url><loc>${escapeXml(url.loc)}</loc>${url.lastmod ? `<lastmod>${escapeXml(url.lastmod)}</lastmod>` : ''}${links}</url>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${body}</urlset>`;
}

/** <sitemapindex> de la plataforma: un sitemap por sitio publicado. */
export const sitemapIndexXml = (entries: Array<{ loc: string; lastmod?: string }>): string =>
  `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries
    .map((entry) => `<sitemap><loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''}</sitemap>`)
    .join('')}</sitemapindex>`;

/**
 * Las paginas indexables de un sitio: cada pagina activa y la tienda (catalogo) en cada idioma, mas una ficha por producto.
 * Nunca el carrito ni el seguimiento de un pedido (enlace secreto). `basePath` es el prefijo /s/<slug> del modo ruta.
 */
export function siteSitemapUrls(site: SiteData, itemSlugs: string[]): SitemapUrl[] {
  const origin = new URL(site.origin);
  const basePath = origin.pathname === '/' ? '' : origin.pathname;
  const at = (path: string) => `${origin.origin}${basePath}${path === '/' ? '' : path}` || origin.origin;
  const lastmod = site.publishedAt;
  const urls: SitemapUrl[] = [];
  for (const page of site.pages) {
    const alternates = site.locales.map((locale) => ({ locale, href: at(sitePagePath(locale, page.key)) }));
    for (const alt of alternates) urls.push({ loc: alt.href, lastmod, alternates });
  }
  if (site.store) {
    const shop = (locale: Locale) => storePaths(locale).catalog;
    const alternates = site.locales.map((locale) => ({ locale, href: at(shop(locale)) }));
    for (const alt of alternates) urls.push({ loc: alt.href, lastmod, alternates });
    for (const slug of itemSlugs) {
      const itemAlternates = site.locales.map((locale) => ({ locale, href: at(`${storePaths(locale).item}/${encodeURIComponent(slug)}`) }));
      for (const alt of itemAlternates) urls.push({ loc: alt.href, alternates: itemAlternates });
    }
  }
  return urls;
}

/** robots.txt de la plataforma (modo ruta: manda en todo el dominio, asi que cubre /s/<slug>/...). */
export const platformRobots = (sitesBaseUrl: string): string =>
  ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /preview', 'Disallow: /s/*/pedido/', 'Disallow: /s/*/en/pedido/', 'Disallow: /s/*/store-api/', 'Disallow: /s/*/tienda/carrito', 'Disallow: /s/*/en/tienda/carrito', `Sitemap: ${sitesBaseUrl.replace(/\/$/, '')}/sitemap.xml`, ''].join('\n');

/** robots.txt de un sitio en su propio subdominio (modo subdominio). */
export const siteRobots = (origin: string): string =>
  ['User-agent: *', 'Allow: /', 'Disallow: /pedido/', 'Disallow: /en/pedido/', 'Disallow: /store-api/', 'Disallow: /tienda/carrito', 'Disallow: /en/tienda/carrito', `Sitemap: ${origin.replace(/\/$/, '')}/sitemap.xml`, ''].join('\n');

const headers = (env: SitesEnv) => ({ accept: 'application/json', 'x-app-client': 'sites', 'x-app-key': env.sitesKey });

/** Sitios publicados para el sitemap de la plataforma; [] si el API no responde (el sitemap sale vacio, no rompe). */
export async function fetchSitemapSites(env: SitesEnv, fetcher: typeof fetch = fetch): Promise<Array<{ slug: string; origin: string; updatedAt: string }>> {
  try {
    const response = await fetcher(new URL('/api/public/sites/sitemap', env.apiUrl), { headers: headers(env), signal: AbortSignal.timeout(env.apiTimeoutMs), redirect: 'error' });
    const body: unknown = response.ok ? await response.json().catch(() => null) : null;
    return Array.isArray(body) ? body.filter((row): row is { slug: string; origin: string; updatedAt: string } => typeof row?.slug === 'string' && typeof row?.origin === 'string' && typeof row?.updatedAt === 'string') : [];
  } catch {
    return [];
  }
}

/** Slugs de los productos visibles de un host (hasta SITEMAP_ITEM_PAGES paginas del catalogo publico). */
export async function fetchItemSlugs(env: SitesEnv, host: string, fetcher: typeof fetch = fetch): Promise<string[]> {
  const slugs: string[] = [];
  for (let page = 1; page <= SITEMAP_ITEM_PAGES; page++) {
    const url = new URL('/api/public/catalog', env.apiUrl);
    url.searchParams.set('host', host);
    url.searchParams.set('page', String(page));
    let body: { items?: Array<{ slug?: unknown }>; pageCount?: unknown } | null = null;
    try {
      const response = await fetcher(url, { headers: headers(env), signal: AbortSignal.timeout(env.apiTimeoutMs), redirect: 'error' });
      body = response.ok ? ((await response.json().catch(() => null)) as typeof body) : null;
    } catch {
      body = null;
    }
    if (!body || !Array.isArray(body.items)) break;
    for (const item of body.items) if (typeof item.slug === 'string') slugs.push(item.slug);
    if (typeof body.pageCount !== 'number' || page >= body.pageCount) break;
  }
  return slugs;
}
