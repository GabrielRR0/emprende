/** Topes del catalogo (ademas del limite de productos del plan, que decide PlanLimitsService). */
export const CATALOG_LIMITS = {
  nameMax: 120,
  descriptionMax: 3000,
  slugMax: 60,
  variantsPerItem: 20,
  variantNameMax: 60,
  imagesPerItem: 8,
  categoriesPerSite: 50,
  categoryNameMax: 60,
  /** Productos por pedido de carga masiva. */
  bulkMax: 50,
  /** Productos por pagina en el catalogo publico. */
  pageSize: 24,
  /** Destacados que viajan con el sitio (home). */
  featuredMax: 8,
  stockMax: 1_000_000,
} as const;

export const ITEM_KINDS = ['PRODUCT', 'SERVICE'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

const ITEM_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isItemSlug = (value: unknown): value is string => typeof value === 'string' && value.length <= CATALOG_LIMITS.slugMax && ITEM_SLUG.test(value);

/** Slug de un producto desde su nombre: sin tildes, minusculas y guiones. Puede quedar vacio (el API usa un respaldo). */
export const itemSlugFrom = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CATALOG_LIMITS.slugMax - 7)
    .replace(/-+$/g, '');
