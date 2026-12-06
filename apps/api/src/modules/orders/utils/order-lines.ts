import { MAX_AMOUNT, ORDER_LIMITS, type LocalizedText, type StoreOrderLineInput } from '@app/shared';

/** Lo minimo de un producto para ponerle precio a una linea (el modulo de catalogo lo entrega ya filtrado al sitio). */
export interface PricedItem {
  id: string;
  name: unknown;
  price: number | null;
  stock: number | null;
  variants: Array<{ id: string; name: unknown; price: number | null; stock: number | null }>;
}

export interface PricedLine {
  itemId: string;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** Error de una linea con un codigo estable para que la tienda lo muestre. */
export class OrderLineError extends Error {
  constructor(
    readonly code: 'ITEM_NOT_FOUND' | 'VARIANT_REQUIRED' | 'VARIANT_NOT_FOUND' | 'PRICE_ON_REQUEST' | 'OUT_OF_STOCK' | 'DUPLICATE_LINE' | 'TOO_MANY_LINES' | 'TOTAL_TOO_HIGH',
    message: string,
    readonly line?: number,
  ) {
    super(message);
  }
}

const label = (value: unknown, locale: 'es' | 'en'): string => {
  const text = value as Partial<LocalizedText> | null;
  return ((locale === 'en' && text?.en?.trim()) || text?.es || '').slice(0, 160);
};

/**
 * Precio de cada linea con los datos de la BASE (el navegador solo dice que producto, que variante y cuantos):
 *   - el producto debe estar en `items` (activo, visible y de este sitio); si tiene variantes, hay que elegir una suya;
 *   - precio de la variante, o el del producto; sin precio ("consultar") no se puede pedir;
 *   - si hay stock controlado y no alcanza, se avisa ya (el descuento real es al aceptar el pedido);
 *   - nada de lineas repetidas, ni mas de ORDER_LIMITS.lines, ni un total sobre MAX_AMOUNT.
 * El nombre se copia al pedido en el idioma del comprador: si despues cambia el producto, el pedido no cambia.
 */
export function priceLines(lines: StoreOrderLineInput[], items: PricedItem[], locale: 'es' | 'en'): { lines: PricedLine[]; subtotal: number } {
  if (lines.length > ORDER_LIMITS.lines) throw new OrderLineError('TOO_MANY_LINES', `Maximo ${ORDER_LIMITS.lines} productos distintos por pedido`);
  const byId = new Map(items.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const priced = lines.map((line, i) => {
    const key = `${line.itemId}|${line.variantId ?? ''}`;
    if (seen.has(key)) throw new OrderLineError('DUPLICATE_LINE', 'Hay un producto repetido en el pedido', i);
    seen.add(key);
    const item = byId.get(line.itemId);
    if (!item) throw new OrderLineError('ITEM_NOT_FOUND', 'Un producto ya no esta disponible', i);
    let variant: PricedItem['variants'][number] | null = null;
    if (item.variants.length > 0) {
      if (!line.variantId) throw new OrderLineError('VARIANT_REQUIRED', `Elige una opcion de "${label(item.name, locale)}"`, i);
      variant = item.variants.find((v) => v.id === line.variantId) ?? null;
      if (!variant) throw new OrderLineError('VARIANT_NOT_FOUND', 'Una opcion elegida ya no esta disponible', i);
    } else if (line.variantId) {
      throw new OrderLineError('VARIANT_NOT_FOUND', 'Una opcion elegida ya no esta disponible', i);
    }
    const unitPrice = variant?.price ?? item.price;
    if (unitPrice === null) throw new OrderLineError('PRICE_ON_REQUEST', `"${label(item.name, locale)}" no tiene precio: consulta al vendedor`, i);
    const stock = variant ? variant.stock : item.stock;
    if (stock !== null && stock < line.quantity) throw new OrderLineError('OUT_OF_STOCK', `No hay stock suficiente de "${label(item.name, locale)}"`, i);
    return {
      itemId: item.id,
      variantId: variant?.id ?? null,
      name: label(item.name, locale),
      variantName: variant ? label(variant.name, locale).slice(0, 80) : null,
      unitPrice,
      quantity: line.quantity,
      lineTotal: unitPrice * line.quantity,
    };
  });
  const subtotal = priced.reduce((sum, line) => sum + line.lineTotal, 0);
  if (subtotal > MAX_AMOUNT) throw new OrderLineError('TOTAL_TOO_HIGH', 'El total del pedido es demasiado alto');
  return { lines: priced, subtotal };
}

/** Unidades a descontar (o devolver) por fila de stock, sumando lineas. Variante si hay; si no, el producto. */
export function stockMoves(lines: Array<{ itemId: string | null; variantId: string | null; quantity: number }>) {
  const items = new Map<string, number>();
  const variants = new Map<string, number>();
  for (const line of lines) {
    if (line.variantId) variants.set(line.variantId, (variants.get(line.variantId) ?? 0) + line.quantity);
    else if (line.itemId) items.set(line.itemId, (items.get(line.itemId) ?? 0) + line.quantity);
  }
  // Siempre en el mismo orden (por id): dos aceptaciones a la vez bloquean filas en igual orden y no se traban.
  const sorted = (map: Map<string, number>) => [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  return { items: sorted(items), variants: sorted(variants) };
}
