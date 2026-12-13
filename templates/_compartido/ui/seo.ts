import { CURRENCIES, type SiteData, type SiteDataPage } from '@app/shared';
import { imageId, mediaSources, sectionReader, text } from './content';
import type { RenderContext } from './types';

/** Datos estructurados (schema.org) y metas sociales de una pagina. Funciones puras: el Document solo las pinta. */
export interface PageSeo {
  /** Imagen para Open Graph / Twitter (URL absoluta) o null. */
  image: string | null;
  /** Bloques JSON-LD de la pagina. */
  jsonLd: Array<Record<string, unknown>>;
}

/** La primera imagen subida que aparece en las secciones de la pagina (la portada suele ser la mejor para compartir). */
function firstImage(page: SiteDataPage, ctx: RenderContext): string | null {
  const read = sectionReader(page);
  for (const section of page.sections) {
    const content = read(section.key);
    for (const value of Object.values(content)) {
      const id = imageId(value);
      const media = id ? mediaSources(ctx.mediaBaseUrl, id) : null;
      if (media) return media.src;
    }
  }
  return null;
}

const price = (amount: number, currency: SiteData['currency']): string => (amount / 10 ** CURRENCIES[currency].digits).toFixed(CURRENCIES[currency].digits);

/** Raiz de la direccion del sitio (para el `url` de la organizacion): la canonica sin la ruta de la pagina. */
const siteRoot = (ctx: RenderContext): string => ctx.nav.find((entry) => entry.key === 'home')?.href ?? '/';

/**
 * Open Graph + JSON-LD: el sitio (WebSite + Organization o LocalBusiness si tiene sedes) en cada pagina, y el producto
 * (Product con su oferta) en la ficha. No inventa datos: solo usa lo que el emprendedor ya publico.
 */
export function pageSeo(site: SiteData, page: SiteDataPage, ctx: RenderContext, origin: string): PageSeo {
  const item = ctx.store?.item ?? null;
  const itemImage = item?.images[0] ?? item?.image ?? null;
  const itemMedia = itemImage ? mediaSources(ctx.mediaBaseUrl, itemImage) : null;
  const image = itemMedia?.src ?? firstImage(page, ctx);
  const homeUrl = `${origin}${siteRoot(ctx) === '/' ? '' : siteRoot(ctx)}` || origin;
  const places = (site.store?.locations ?? []).filter((location) => location.address);
  const business: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': places.length > 0 ? 'LocalBusiness' : 'Organization',
    name: site.name,
    url: homeUrl,
    ...(image ? { image } : {}),
    ...(places[0] ? { address: { '@type': 'PostalAddress', streetAddress: places[0].address }, geo: { '@type': 'GeoCoordinates', latitude: places[0].lat, longitude: places[0].lng } } : {}),
    ...(places[0]?.phone ? { telephone: places[0].phone } : {}),
  };
  const jsonLd: PageSeo['jsonLd'] = [business];
  if (page.key === 'home' && !item) jsonLd.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: homeUrl, inLanguage: ctx.locale });
  if (item) {
    const description = item.description ? text(item.description, ctx.locale) : '';
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: text(item.name, ctx.locale),
      ...(description ? { description: description.slice(0, 500) } : {}),
      ...(image ? { image: [image] } : {}),
      url: ctx.canonical,
      ...(item.price !== null
        ? { offers: { '@type': 'Offer', price: price(item.price, site.currency), priceCurrency: site.currency, availability: item.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: ctx.canonical } }
        : {}),
    });
  }
  return { image, jsonLd };
}

/**
 * JSON-LD listo para ir dentro de <script type='application/ld+json'>: se escapa `<` para que un texto del emprendedor
 * ('</script>') nunca cierre la etiqueta ni inyecte HTML.
 */
export const jsonLdText = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (ch) => (ch === '\u2028' ? '\\u2028' : '\\u2029'));
