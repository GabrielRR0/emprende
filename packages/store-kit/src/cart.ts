import { ORDER_LIMITS, type StoreOrderLineInput } from '@app/shared';

/**
 * Una linea del carrito. Lo que se guarda en el navegador es solo para MOSTRAR (nombre, precio, foto): el pedido manda
 * unicamente itemId, variantId y cantidad, y el API pone los precios con los datos de la base.
 */
export interface CartLine {
  itemId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  /** Precio unitario que se vio al agregar (unidades menores); null = "consultar". */
  unitPrice: number | null;
  image: string | null;
  quantity: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const lineKey = (line: Pick<CartLine, 'itemId' | 'variantId'>) => `${line.itemId}|${line.variantId ?? ''}`;

const clampQty = (n: number) => Math.min(ORDER_LIMITS.quantity, Math.max(1, Math.trunc(n)));

/** Agrega una linea; si ya existe suma cantidades (hasta el tope por producto). Devuelve una lista nueva. */
export function addLine(lines: readonly CartLine[], line: CartLine): CartLine[] {
  const key = lineKey(line);
  const found = lines.find((l) => lineKey(l) === key);
  if (found) return lines.map((l) => (l === found ? { ...l, ...line, quantity: clampQty(l.quantity + line.quantity) } : l));
  if (lines.length >= ORDER_LIMITS.lines) return [...lines];
  return [...lines, { ...line, quantity: clampQty(line.quantity) }];
}

/** Cantidad nueva de una linea; 0 o menos la quita. */
export function setQuantity(lines: readonly CartLine[], key: string, quantity: number): CartLine[] {
  if (!Number.isFinite(quantity) || quantity < 1) return lines.filter((l) => lineKey(l) !== key);
  return lines.map((l) => (lineKey(l) === key ? { ...l, quantity: clampQty(quantity) } : l));
}

export const cartCount = (lines: readonly CartLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0);

/** Suma de lo que se vio al agregar; null si alguna linea no tiene precio (el total real lo da el API). */
export function cartSubtotal(lines: readonly CartLine[]): number | null {
  let total = 0;
  for (const l of lines) {
    if (l.unitPrice === null) return null;
    total += l.unitPrice * l.quantity;
  }
  return total;
}

export const toOrderLines = (lines: readonly CartLine[]): StoreOrderLineInput[] =>
  lines.map((l) => ({ itemId: l.itemId, variantId: l.variantId, quantity: l.quantity }));

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);

/**
 * Lee lo guardado en localStorage. Ese texto lo puede haber tocado cualquiera (o una version vieja): se valida cada campo
 * y lo que no sirve se descarta, sin romper la tienda.
 */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw || raw.length > 100_000) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: CartLine[] = [];
  for (const entry of data.slice(0, ORDER_LIMITS.lines)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const name = str(e.name, 160);
    const slug = str(e.slug, 60);
    if (typeof e.itemId !== 'string' || !UUID.test(e.itemId) || !name || !slug || !SLUG.test(slug)) continue;
    if (e.variantId !== null && (typeof e.variantId !== 'string' || !UUID.test(e.variantId))) continue;
    if (typeof e.quantity !== 'number' || !Number.isFinite(e.quantity)) continue;
    const unitPrice = typeof e.unitPrice === 'number' && Number.isInteger(e.unitPrice) && e.unitPrice >= 0 ? e.unitPrice : null;
    const image = typeof e.image === 'string' && UUID.test(e.image) ? e.image : null;
    const key = `${e.itemId}|${e.variantId ?? ''}`;
    if (out.some((l) => lineKey(l) === key)) continue;
    out.push({ itemId: e.itemId, variantId: (e.variantId as string | null) ?? null, slug, name, variantName: str(e.variantName, 80), unitPrice, image, quantity: clampQty(e.quantity) });
  }
  return out;
}
