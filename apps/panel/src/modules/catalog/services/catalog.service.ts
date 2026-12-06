import type { ItemKind, LocalizedText } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de CatalogItemResource / CatalogItemListResource / CatalogCategoryResource del API (modules/catalog/contracts/resources). */
export interface CatalogItem {
  id: string;
  kind: ItemKind;
  slug: string;
  name: LocalizedText;
  description: LocalizedText | null;
  /** Unidad menor de la moneda del sitio; null = "consultar". */
  price: number | null;
  compareAtPrice: number | null;
  /** null = sin control de stock. */
  stock: number | null;
  featured: boolean;
  visible: boolean;
  categoryId: string | null;
  position: number;
  /** Ids de media; la primera es la principal. */
  images: string[];
}
export interface ItemList {
  items: CatalogItem[];
  nextCursor: string | null;
  /** Productos del sitio (visibles y ocultos): lo que cuenta para el plan. */
  total: number;
  /** Tope del plan; null = ilimitado. */
  limit: number | null;
}
export interface Category {
  id: string;
  name: LocalizedText;
  position: number;
}
/** Lo que se manda al crear o editar. Al editar solo viaja lo que cambia; las variantes que no se mandan se conservan. */
export interface ItemInput {
  kind?: ItemKind;
  name?: LocalizedText;
  description?: LocalizedText | null;
  price?: number | null;
  compareAtPrice?: number | null;
  stock?: number | null;
  featured?: boolean;
  visible?: boolean;
  categoryId?: string | null;
  images?: string[];
}

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}/catalog`;

export const catalogService = {
  list: (siteId: string, after?: string) => api<ItemList>(`${base(siteId)}/items${after ? `?after=${encodeURIComponent(after)}` : ''}`),
  one: (siteId: string, id: string) => api<CatalogItem>(`${base(siteId)}/items/${encodeURIComponent(id)}`),
  create: (siteId: string, input: ItemInput) => api<CatalogItem>(`${base(siteId)}/items`, { method: 'POST', json: input }),
  update: (siteId: string, id: string, input: ItemInput) => api<CatalogItem>(`${base(siteId)}/items/${encodeURIComponent(id)}`, { method: 'PATCH', json: input }),
  remove: (siteId: string, id: string) => api<void>(`${base(siteId)}/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  categories: (siteId: string) => api<{ items: Category[] }>(`${base(siteId)}/categories`).then((r) => r.items),
  createCategory: (siteId: string, name: LocalizedText) => api<Category>(`${base(siteId)}/categories`, { method: 'POST', json: { name } }),
};
