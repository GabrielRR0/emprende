import { DEFAULT_LOCALE, isLocale, type Locale } from '../i18n/locales';

/** Direccion publica de un sitio: <slug>.<host de SITES_BASE_URL>, con el mismo protocolo y puerto. */
export const siteUrl = (sitesBaseUrl: string, slug: string): string => {
  const base = new URL(sitesBaseUrl);
  return `${base.protocol}//${slug}.${base.host}`;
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
