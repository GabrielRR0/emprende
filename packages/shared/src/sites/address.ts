import { DEFAULT_LOCALE, isLocale, type Locale } from '../i18n/locales';

/**
 * Como se abre un sitio publico (lo elige el super admin, ajuste "sites.addressMode"):
 *   path       https://<host>/s/<slug>/...   funciona en cualquier dominio (vercel.app no admite subdominios comodin)
 *   subdomain  https://<slug>.<host>/...     requiere un dominio con comodin *.<host>
 */
export const SITE_ADDRESS_MODES = ['path', 'subdomain'] as const;
export type SiteAddressMode = (typeof SITE_ADDRESS_MODES)[number];
/** Por defecto por ruta: es lo unico que funciona sin dominio propio. */
export const DEFAULT_ADDRESS_MODE: SiteAddressMode = 'path';
export const isSiteAddressMode = (value: unknown): value is SiteAddressMode => SITE_ADDRESS_MODES.includes(value as SiteAddressMode);

/** Prefijo de las rutas de un sitio en modo ruta. */
export const SITE_ROUTE_PREFIX = '/s';

/** Direccion publica de un sitio: <slug>.<host de SITES_BASE_URL>, con el mismo protocolo y puerto. */
export const siteUrl = (sitesBaseUrl: string, slug: string): string => {
  const base = new URL(sitesBaseUrl);
  return `${base.protocol}//${slug}.${base.host}`;
};

/**
 * La direccion publica de un sitio segun el modo: sin barra final, asi que a una ruta de pagina se le pega "/" + pagina.
 * En modo ruta incluye el puerto de la base (`http://localhost:4321/s/yane`).
 */
export const siteAddress = (sitesBaseUrl: string, slug: string, mode: SiteAddressMode): string =>
  mode === 'path' ? `${new URL(sitesBaseUrl).origin}${SITE_ROUTE_PREFIX}/${slug}` : siteUrl(sitesBaseUrl, slug);

/**
 * El Host "virtual" de un sitio abierto por ruta (`yane.mitienda.com`): apps/sites se lo manda al API, que resuelve sitios
 * por subdominio de la base. Asi el API no necesita saber como llego la visita.
 */
export const virtualSiteHost = (sitesBaseUrl: string, slug: string): string => `${slug}.${new URL(sitesBaseUrl).hostname}`;

/**
 * Parte una ruta del modo ruta: `/s/yane` -> { slug: 'yane', rest: '/' }; `/s/yane/en/tienda` -> rest '/en/tienda'.
 * Solo separa; quien la usa valida el slug (slugProblem). null si no empieza por /s/<algo>.
 */
export const parseSiteRoute = (pathname: string): { slug: string; rest: string } | null => {
  const match = /^\/s\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!match) return null;
  return { slug: match[1], rest: match[2] || '/' };
};

/** Host sin puerto, en minusculas y sin punto final (DNS no distingue). */
export const normalizeHost = (rawHost: string): string => rawHost.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');

/**
 * El slug de un Host (`yane.mitienda.com`, con o sin puerto), o null si no es un subdominio directo de los sitios.
 * Solo un nivel: `a.b.mitienda.com` no es un sitio.
 */
export const slugFromHost = (sitesBaseUrl: string, rawHost: string): string | null => {
  const root = new URL(sitesBaseUrl).hostname.toLowerCase();
  const host = normalizeHost(rawHost);
  if (!host.endsWith(`.${root}`)) return null;
  const label = host.slice(0, -(root.length + 1));
  return /^[a-z0-9-]+$/.test(label) ? label : null;
};

/** true si el host es el dominio raiz de los sitios (ahi vive la landing y /s/<slug>). */
export const isRootHost = (sitesBaseUrl: string, rawHost: string): boolean => normalizeHost(rawHost) === new URL(sitesBaseUrl).hostname.toLowerCase();

/**
 * Ruta de una pagina del sitio. Espanol sin prefijo, ingles con /en: home es "/" o "/en"; las demas "/<key>" o "/en/<key>".
 */
export const sitePagePath = (locale: Locale, pageKey: string): string => {
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  if (pageKey === 'home') return prefix || '/';
  return `${prefix}/${pageKey}`;
};

/**
 * Lo contrario de sitePagePath: el idioma y la pagina de una ruta, o null si la ruta no tiene esa forma.
 * No sabe que paginas existen: eso lo decide quien la usa con el SiteData. "/es/..." no vale (el espanol no lleva prefijo)
 * y "/home" tampoco (la portada es "/"): asi cada pagina tiene una sola direccion.
 */
export const parseSitePath = (pathname: string): { locale: Locale; pageKey: string } | null => {
  const parts = pathname.split('/').filter((part) => part !== '');
  let locale: Locale = DEFAULT_LOCALE;
  if (parts.length > 0 && isLocale(parts[0]) && parts[0] !== DEFAULT_LOCALE) locale = parts.shift() as Locale;
  if (parts.length === 0) return { locale, pageKey: 'home' };
  if (parts.length > 1) return null;
  const key = parts[0];
  if (key === 'home' || key === DEFAULT_LOCALE || !/^[a-z][a-z0-9-]{0,39}$/.test(key)) return null;
  return { locale, pageKey: key };
};
