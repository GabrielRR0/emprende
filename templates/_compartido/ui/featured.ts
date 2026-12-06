import { formatMoney, type SiteData } from '@app/shared';
import { text } from './content';
import type { RenderContext } from './types';

/**
 * Tarjetas de "productos destacados" con los productos que el emprendedor marco en su catalogo (SiteData.store.featured),
 * con foto y precio. Sin tienda o sin destacados da [] y la seccion usa los elementos escritos a mano.
 */
export function featuredCards(site: SiteData, ctx: RenderContext) {
  return (site.store?.featured ?? []).map((item) => ({
    title: text(item.name, ctx.locale),
    meta: item.price === null ? ctx.t('item.consult') : formatMoney(item.price, site.currency, ctx.locale),
    image: item.image,
    href: null as string | null,
  }));
}
