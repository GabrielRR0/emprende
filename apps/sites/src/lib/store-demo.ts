import type { StoreItemDetail } from '@app/shared';

/** Producto de ejemplo para ver la ficha de una plantilla de tienda en la vista previa (en un sitio real viene del API). */
export const DEMO_ITEM: StoreItemDetail = {
  id: '00000000-0000-4000-8000-000000000001',
  slug: 'producto-de-ejemplo',
  kind: 'PRODUCT',
  name: { es: 'Producto de ejemplo', en: 'Sample product' },
  price: 12990,
  compareAtPrice: null,
  image: null,
  categoryId: null,
  featured: true,
  available: true,
  description: { es: 'Así se ve la descripción de un producto en esta plantilla.', en: 'This is how a product description looks in this template.' },
  images: [],
  variants: [],
};
