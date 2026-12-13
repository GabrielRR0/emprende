/**
 * Cache de las respuestas (CDN de Vercel, por host):
 *   PAGE      sitio publicado: 60 s fresco y luego se sirve la copia mientras se renueva (un cambio publicado se ve en
 *             ~1 minuto y la visita nunca espera al API).
 *   MISSING   404: poco tiempo, asi un sitio recien publicado aparece pronto.
 *   NO_STORE  errores del API, vista previa y redirecciones raras: nunca se guardan.
 */
export const CACHE = {
  PAGE: 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400',
  MISSING: 'public, max-age=0, s-maxage=30',
  REDIRECT: 'public, max-age=3600, s-maxage=86400',
  NO_STORE: 'no-store',
} as const;

/**
 * Lo que se suma al CSP que arma Astro (cabecera con los hashes de cada script y estilo de la pagina, mas las
 * directivas de astro.config.mjs): que nadie meta el sitio en un iframe. Si una respuesta no trae CSP (endpoints,
 * redirecciones) queda solo esto.
 */
export const CSP_EXTRA = "frame-ancestors 'none'";

/** Agrega CSP_EXTRA al CSP que ya trae la respuesta, sin pisarlo. */
export const withCspExtra = (current: string | null, mediaOrigin: string | null = null, frameOrigin: string | null = null): string => {
  const extra = frameOrigin ? `frame-ancestors ${frameOrigin}` : CSP_EXTRA;
  if (!current) return extra;
  // Las fotos viven en el servidor de media (otro origen): solo ese origen se suma a img-src, nada mas.
  const withMedia = mediaOrigin ? current.replace(/(^|;\s*)(img-src[^;]*)/, (_all, lead: string, directive: string) => `${lead}${directive} ${mediaOrigin}`) : current;
  return `${withMedia.replace(/;\s*$/, '')}; ${extra}`;
};

/**
 * Quien puede meter una pagina en un iframe: solo el panel, y solo la vista previa de plantillas (/preview/..., datos de ejemplo)
 * y la del editor (/preview-draft/<id>/..., el borrador del propio dueno). Existen unicamente con SITES_PREVIEW=1. Cualquier otra
 * pagina (los sitios de clientes) nunca se enmarca.
 */
export const frameOriginFor = (pathname: string, previewEnabled: boolean, panelUrl: string): string | null =>
  previewEnabled && /^\/preview(-draft)?\/[^/]/.test(pathname) ? originOf(panelUrl) : null;

/** Origen (https://host:puerto) de una URL, o null. */
export const originOf = (url: string | null): string | null => {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/** Cabeceras de seguridad de toda respuesta (ademas del CSP). */
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/** Paginas de la tienda: igual que el resto, pero con ubicacion permitida solo para el propio sitio (entrega a domicilio). */
export const STORE_PERMISSIONS_POLICY = SECURITY_HEADERS['Permissions-Policy']!.replace('geolocation=()', 'geolocation=(self)');

/** HSTS solo cuando los sitios van por https (en local no). */
export const HSTS = 'max-age=31536000; includeSubDomains';
