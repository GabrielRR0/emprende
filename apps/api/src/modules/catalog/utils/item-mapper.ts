import type { ItemKind, LocalizedText, StoreItemDetail, StoreItemSummary } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { CatalogCategoryResource, CatalogItemResource } from '../contracts/resources';

/** Un producto se lee siempre con sus imagenes y variantes en orden. */
export const itemInclude = {
  images: { orderBy: { position: 'asc' }, select: { mediaId: true } },
  variants: { orderBy: { position: 'asc' } },
} satisfies DbSupport.Prisma.CatalogItemInclude;
export type ItemWithParts = DbSupport.Prisma.CatalogItemGetPayload<{ include: typeof itemInclude }>;

const text = (value: DbSupport.Prisma.JsonValue | null) => (value as unknown as LocalizedText | null) ?? null;

/** Hay stock si no se controla (null) o si queda; con variantes, basta una disponible. */
export function isAvailable(item: Pick<ItemWithParts, 'stock' | 'variants'>): boolean {
  const has = (stock: number | null) => stock === null || stock > 0;
  return item.variants.length > 0 ? item.variants.some((v) => has(v.stock)) : has(item.stock);
}

export const toItemResource = (item: ItemWithParts): CatalogItemResource => ({
  id: item.id,
  kind: item.kind as ItemKind,
  slug: item.slug,
  name: text(item.name) as LocalizedText,
  description: text(item.description),
  price: item.price,
  compareAtPrice: item.compareAtPrice,
  stock: item.stock,
  featured: item.featured,
  visible: item.status === DbSupport.CatalogItemStatus.ACTIVE,
  categoryId: item.categoryId,
  position: item.position,
  images: item.images.map((i) => i.mediaId),
  variants: item.variants.map((v) => ({ id: v.id, name: text(v.name) as LocalizedText, price: v.price, stock: v.stock, position: v.position })),
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});

/** Lo que ve el comprador: sin stock exacto (solo si hay), sin posiciones ni fechas. */
export const toStoreSummary = (item: ItemWithParts): StoreItemSummary => ({
  id: item.id,
  slug: item.slug,
  kind: item.kind as ItemKind,
  name: text(item.name) as LocalizedText,
  price: item.price,
  compareAtPrice: item.compareAtPrice,
  image: item.images[0]?.mediaId ?? null,
  categoryId: item.categoryId,
  featured: item.featured,
  available: isAvailable(item),
});

export const toStoreDetail = (item: ItemWithParts): StoreItemDetail => ({
  ...toStoreSummary(item),
  description: text(item.description),
  images: item.images.map((i) => i.mediaId),
  variants: item.variants.map((v) => ({ id: v.id, name: text(v.name) as LocalizedText, price: v.price, available: v.stock === null || v.stock > 0 })),
});

export const toCategoryResource = (c: DbSupport.CatalogCategory): CatalogCategoryResource => ({
  id: c.id,
  name: text(c.name) as LocalizedText,
  position: c.position,
});
