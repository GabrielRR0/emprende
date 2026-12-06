import { DEFAULT_LOCALE, isLocale, type Locale } from '@app/shared';

/**
 * Rutas de la tienda de un sitio (solo existen si el sitio tiene tienda):
 *   /tienda                    catalogo                 (en ingles: /en/tienda)
 *   /tienda/producto/<slug>    ficha de un producto
 *   /tienda/carrito            carrito y checkout
 *   /pedido/<token>            seguimiento del pedido (enlace secreto; se muestra con la pagina "carrito" de la plantilla)
 */
export type StorePageKey = 'catalogo' | 'producto' | 'carrito';
export interface StoreRoute {
  locale: Locale;
  pageKey: StorePageKey;
  itemSlug: string | null;
  orderToken: string | null;
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
/** Mismo formato que valida el API (base64url de 32 bytes). */
const TOKEN = /^[A-Za-z0-9_-]{32,96}$/;

export function parseStorePath(pathname: string): StoreRoute | null {
  const parts = pathname.split('/').filter((part) => part !== '');
  let locale: Locale = DEFAULT_LOCALE;
  if (parts.length > 0 && isLocale(parts[0]) && parts[0] !== DEFAULT_LOCALE) locale = parts.shift() as Locale;
  const route = (pageKey: StorePageKey, itemSlug: string | null = null, orderToken: string | null = null): StoreRoute => ({ locale, pageKey, itemSlug, orderToken });
  if (parts[0] === 'pedido') return parts.length === 2 && TOKEN.test(parts[1]!) ? route('carrito', null, parts[1]!) : null;
  if (parts[0] !== 'tienda') return null;
  if (parts.length === 1) return route('catalogo');
  if (parts.length === 2 && parts[1] === 'carrito') return route('carrito');
  if (parts.length === 3 && parts[1] === 'producto' && SLUG.test(parts[2]!)) return route('producto', parts[2]!);
  return null;
}

/** Las direcciones de la tienda en un idioma (con el prefijo de la vista previa si lo hay). */
export function storePaths(locale: Locale, basePath = '') {
  const prefix = `${basePath}${locale === DEFAULT_LOCALE ? '' : `/${locale}`}`;
  return {
    catalog: `${prefix}/tienda`,
    item: `${prefix}/tienda/producto`,
    cart: `${prefix}/tienda/carrito`,
    order: `${prefix}/pedido`,
  };
}

/** Direccion de una pagina de la tienda en un idioma. */
export function storePagePath(locale: Locale, route: Pick<StoreRoute, 'pageKey' | 'itemSlug' | 'orderToken'>, basePath = ''): string {
  const paths = storePaths(locale, basePath);
  if (route.orderToken) return `${paths.order}/${route.orderToken}`;
  if (route.pageKey === 'producto' && route.itemSlug) return `${paths.item}/${route.itemSlug}`;
  return route.pageKey === 'carrito' ? paths.cart : paths.catalog;
}
