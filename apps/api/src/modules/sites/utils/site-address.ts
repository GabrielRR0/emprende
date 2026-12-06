// La direccion de un sitio se calcula igual en el API y en apps/sites: vive en @app/shared.
export { siteUrl, slugFromHost } from '@app/shared';

/** Clave de la cache del sitio publico: sites la borra al cambiar algo visible y public la usa al leer. */
export const publicSiteCacheKey = (slug: string): string => `public:site:${slug}`;
