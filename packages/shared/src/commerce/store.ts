import type { LocalizedText, Locale } from '../i18n/locales';
import type { ItemKind } from './catalog';
import type { CurrencyCode } from './money';
import type { OrderStatus } from './orders';

/**
 * Lo que ve un comprador de la tienda (API publico -> apps/sites -> islas de store-kit). Nada de esto lleva datos del
 * dueno, costos internos ni metodos de cobro antes de que el pedido este aceptado.
 */

export interface StoreCategory {
  id: string;
  name: LocalizedText;
}

export interface StoreItemSummary {
  id: string;
  slug: string;
  kind: ItemKind;
  name: LocalizedText;
  /** Precio en unidades menores de la moneda del sitio; null = "consultar". */
  price: number | null;
  compareAtPrice: number | null;
  /** Id de la imagen principal (media); null = sin imagen. */
  image: string | null;
  categoryId: string | null;
  featured: boolean;
  /** false = sin stock (en el item y en todas sus variantes). */
  available: boolean;
}

export interface StoreVariant {
  id: string;
  name: LocalizedText;
  price: number | null;
  available: boolean;
}

export interface StoreItemDetail extends StoreItemSummary {
  description: LocalizedText | null;
  images: string[];
  variants: StoreVariant[];
}

export interface StoreCatalogPage {
  items: StoreItemSummary[];
  /** Pagina pedida (desde 1). Si esta fuera de rango llega vacia y `pageCount` dice hasta donde hay. */
  page: number;
  pageCount: number;
  total: number;
}

export interface StoreLocation {
  id: string;
  name: LocalizedText;
  address: string;
  lat: number;
  lng: number;
  hours: LocalizedText | null;
  phone: string | null;
}

export interface StoreDeliveryZone {
  id: string;
  name: LocalizedText;
  lat: number;
  lng: number;
  radiusKm: number;
  fee: number;
  eta: LocalizedText | null;
}

/** La tienda de un sitio, dentro de SiteData. null = el sitio no tiene tienda. */
export interface SiteStore {
  templateId: string;
  categories: StoreCategory[];
  featured: StoreItemSummary[];
  locations: StoreLocation[];
  deliveryZones: StoreDeliveryZone[];
}

export interface StoreDeliveryQuote {
  covered: boolean;
  zone: { id: string; name: LocalizedText; eta: LocalizedText | null } | null;
  /** Costo de envio calculado por el API (nunca el que mande el navegador). */
  fee: number | null;
}

export interface StoreOrderLineInput {
  itemId: string;
  variantId?: string | null;
  quantity: number;
}

export interface StoreOrderInput {
  locale: Locale;
  customer: { name: string; phone: string; email?: string | null };
  lines: StoreOrderLineInput[];
  fulfillment: 'PICKUP' | 'DELIVERY';
  locationId?: string | null;
  delivery?: { lat: number; lng: number; address: string } | null;
  note?: string | null;
}

export interface StoreOrderCreated {
  number: number;
  /** Secreto del enlace /pedido/<token>: se muestra UNA vez (en la base solo queda su hash). */
  token: string;
  total: number;
  currency: CurrencyCode;
}

export interface StorePaymentMethod {
  id: string;
  type: string;
  typeName: LocalizedText;
  label: string;
  fields: Array<{ key: string; label: LocalizedText; value: string }>;
}

export interface StorePaymentReport {
  id: string;
  methodLabel: string;
  reference: string;
  amount: number;
  paidOn: string;
  status: 'SUBMITTED' | 'CONFIRMED' | 'REJECTED';
  rejectionReason: string | null;
  createdAt: string;
}

export interface StoreOrderView {
  number: number;
  status: OrderStatus;
  currency: CurrencyCode;
  locale: Locale;
  fulfillment: 'PICKUP' | 'DELIVERY';
  lines: Array<{ name: string; variantName: string | null; unitPrice: number; quantity: number; lineTotal: number }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  location: { name: LocalizedText; address: string } | null;
  deliveryAddress: string | null;
  /** Solo con el pedido ACEPTADO; antes y despues llega vacio. */
  paymentMethods: StorePaymentMethod[];
  payments: StorePaymentReport[];
  canCancel: boolean;
  canReport: boolean;
  createdAt: string;
}
