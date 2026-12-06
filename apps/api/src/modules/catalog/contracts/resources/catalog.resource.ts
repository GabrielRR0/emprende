import type { ItemKind, LocalizedText } from '@app/shared';

export interface CatalogVariantResource {
  id: string;
  name: LocalizedText;
  price: number | null;
  stock: number | null;
  position: number;
}

/** Un producto o servicio como lo ve su dueno en el panel. */
export interface CatalogItemResource {
  id: string;
  kind: ItemKind;
  slug: string;
  name: LocalizedText;
  description: LocalizedText | null;
  price: number | null;
  compareAtPrice: number | null;
  stock: number | null;
  featured: boolean;
  /** false = el dueno lo oculto de la tienda. */
  visible: boolean;
  categoryId: string | null;
  position: number;
  /** Ids de imagenes (media), la primera es la principal. */
  images: string[];
  variants: CatalogVariantResource[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogItemListResource {
  items: CatalogItemResource[];
  /** Para pedir la pagina siguiente (`after`); null = no hay mas. */
  nextCursor: string | null;
  /** Productos del sitio (visibles y ocultos): es lo que cuenta para el plan. */
  total: number;
  /** Tope del plan; null = ilimitado. Si `total` lo supera (bajo de plan), la tienda muestra solo los primeros. */
  limit: number | null;
}

export interface CatalogBulkResource {
  created: number;
  items: CatalogItemResource[];
}

export interface CatalogCategoryResource {
  id: string;
  name: LocalizedText;
  position: number;
}

export interface CatalogCategoryListResource {
  items: CatalogCategoryResource[];
}
