import { parseSitePath, sitePagePath, type Locale, type SiteData, type SiteDataPage, type StoreItemDetail } from '@app/shared';
import { storePagePath, storePaths, type StoreRoute } from './store-routes';
import { commonDictionaries, createT, type RegisteredTemplate, type RenderContext } from '@app/templates/registry';

/** La pagina y el idioma que pide una ruta, solo si el sitio los tiene activos (si no: null y la ruta da 404). */
export function resolveView(site: SiteData, pathname: string): { locale: Locale; page: SiteDataPage } | null {
  const parsed = parseSitePath(pathname);
  if (!parsed || !site.locales.includes(parsed.locale)) return null;
  const page = site.pages.find((p) => p.key === parsed.pageKey);
  return page ? { locale: parsed.locale, page } : null;
}

/**
 * Una seccion que el dueno aun no escribio (sin contenido guardado) muestra el texto de ejemplo de la plantilla (su
 * fixtures/demo.json), el mismo de la vista previa: asi el sitio nunca sale en blanco. Una seccion con algo guardado no se toca.
 */
export function withExampleContent(page: SiteDataPage, template: RegisteredTemplate): SiteDataPage {
  const example = template.fixtures.demo?.pages.find((p) => p.key === page.key);
  if (!example) return page;
  const isEmpty = (content: unknown) => typeof content !== 'object' || content === null || Object.keys(content).length === 0;
  return {
    ...page,
    sections: page.sections.map((section) => {
      const sample = example.sections.find((s) => s.key === section.key);
      return sample && isEmpty(section.content) ? { ...section, content: sample.content } : section;
    }),
  };
}

export interface ContextInput {
  site: SiteData;
  page: SiteDataPage;
  locale: Locale;
  template: RegisteredTemplate;
  /** Origen publico del sitio (https://<slug>.mitienda.com): canonical y hreflang absolutos. */
  origin: string;
  /** Prefijo de las rutas ('' en un sitio; '/preview/<id>' en la vista previa). */
  basePath?: string;
  mediaBaseUrl: string | null;
  platformUrl: string;
  preview?: boolean;
  /** Pagina de la tienda (/tienda, /pedido): con ella `page` es la pagina de la tienda y el menu es el del sitio. */
  store?: { route: StoreRoute; item: StoreItemDetail | null; turnstileSiteKey: string | null };
}

/** Arma el RenderContext de una pagina: menu, versiones por idioma, canonical y traductor. */
export function renderContext(input: ContextInput): RenderContext {
  const { site, page, locale, template, origin, basePath = '', mediaBaseUrl, platformUrl, preview = false, store } = input;
  const path = (loc: Locale, key: string) => {
    const own = sitePagePath(loc, key);
    return basePath ? `${basePath}${own === '/' ? '' : own}` : own;
  };
  const here = (loc: Locale) => (store ? storePagePath(loc, store.route, basePath) : path(loc, page.key));
  const nav = site.pages.map((p) => ({ key: p.key, href: path(locale, p.key), current: !store && p.key === page.key }));
  // El sitio con tienda suma "Tienda" al menu de todas sus paginas.
  if (site.store) nav.push({ key: 'tienda', href: storePaths(locale, basePath).catalog, current: !!store });
  const paths = storePaths(locale, basePath);
  return {
    locale,
    nav,
    alternates: site.locales.map((loc) => ({ locale: loc, href: `${origin}${here(loc)}` })),
    canonical: `${origin}${here(locale)}`,
    mediaBaseUrl,
    platformUrl,
    preview,
    ...(store
      ? { store: { catalogPath: paths.catalog, itemPath: paths.item, cartPath: paths.cart, orderPath: paths.order, turnstileSiteKey: store.turnstileSiteKey, item: store.item, orderToken: store.route.orderToken } }
      : {}),
    t: createT(locale, template.dictionaries, commonDictionaries),
  };
}
