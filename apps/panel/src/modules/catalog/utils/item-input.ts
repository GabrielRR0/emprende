import { CATALOG_LIMITS, type CurrencyCode, type ItemKind, type LocalizedText } from '@app/shared';
import { toMinorUnits } from '@/lib/money';
import type { ItemInput } from '../services/catalog.service';

/** Lo que la persona escribe en el formulario (todo texto, tal cual). */
export interface ItemForm {
  kind: ItemKind;
  name: LocalizedText;
  description: LocalizedText;
  price: string;
  /** "Precio a consultar": no se muestra monto. */
  consult: boolean;
  compareAtPrice: string;
  stock: string;
  featured: boolean;
  categoryId: string;
  images: string[];
}

export const emptyForm = (): ItemForm => ({
  kind: 'PRODUCT',
  name: { es: '' },
  description: { es: '' },
  price: '',
  consult: false,
  compareAtPrice: '',
  stock: '',
  featured: false,
  categoryId: '',
  images: [],
});

/** Texto localizado limpio: el ingles vacio no se manda. */
const clean = (text: LocalizedText): LocalizedText => {
  const en = text.en?.trim();
  return en ? { es: text.es.trim(), en } : { es: text.es.trim() };
};

export type ItemProblem = 'name' | 'price' | 'compareAtPrice' | 'stock';

/**
 * Formulario -> lo que recibe el API, o los campos que no sirven.
 *  - nombre obligatorio; sin precio solo si marco "a consultar" (no se guarda un producto sin precio por descuido);
 *  - precio anterior y stock vacios = sin precio anterior / sin control de stock;
 *  - el stock no aplica a un servicio.
 */
export function buildItemInput(form: ItemForm, currency: CurrencyCode): { input: ItemInput; problems: [] } | { input: null; problems: ItemProblem[] } {
  const problems: ItemProblem[] = [];
  const name = clean(form.name);
  if (!name.es || name.es.length > CATALOG_LIMITS.nameMax) problems.push('name');

  let price: number | null = null;
  if (!form.consult) {
    price = toMinorUnits(form.price, currency);
    if (price === null) problems.push('price');
  }
  let compareAtPrice: number | null = null;
  if (form.compareAtPrice.trim()) {
    compareAtPrice = toMinorUnits(form.compareAtPrice, currency);
    if (compareAtPrice === null) problems.push('compareAtPrice');
  }
  let stock: number | null = null;
  if (form.kind === 'PRODUCT' && form.stock.trim()) {
    stock = /^\d+$/.test(form.stock.trim()) ? Number(form.stock.trim()) : null;
    if (stock === null || stock > CATALOG_LIMITS.stockMax) problems.push('stock');
  }
  if (problems.length > 0) return { input: null, problems };

  const description = clean(form.description);
  return {
    problems: [],
    input: {
      kind: form.kind,
      name,
      description: description.es ? description : null,
      price,
      compareAtPrice,
      stock,
      featured: form.featured,
      categoryId: form.categoryId || null,
      images: form.images,
    },
  };
}
