import type { TemplateManifest } from '@app/shared';

/** Manifiesto de "tienda-belleza" (categoria tienda). Ver README.md del paquete, "Manifiesto". */
const manifest: TemplateManifest = {
  "id": "tienda-belleza",
  "category": "tienda",
  "kind": "store",
  "name": {
    "es": "Tienda Belleza y accesorios",
    "en": "Beauty Shop"
  },
  "description": {
    "es": "Tienda en crema elegante para belleza, joyas y accesorios: tarjetas con arco, carrito de pedido, claro u oscuro y el color de tu marca.",
    "en": "Elegant cream store for beauty, jewelry and accessories: arched cards, order cart, light or dark, in your brand color."
  },
  "minPlan": null,
  "pages": [
    {
      "key": "catalogo",
      "sections": [
        {
          "key": "catalogo",
          "label": {
            "es": "Catálogo",
            "en": "Catalog"
          },
          "fields": {
            "title": {
              "type": "text",
              "max": 80
            },
            "intro": {
              "type": "text",
              "max": 200
            }
          }
        }
      ]
    },
    {
      "key": "producto",
      "sections": [
        {
          "key": "producto",
          "label": {
            "es": "Ficha de producto",
            "en": "Product page"
          },
          "fields": {
            "note": {
              "type": "text",
              "max": 200
            }
          }
        }
      ]
    },
    {
      "key": "carrito",
      "sections": [
        {
          "key": "carrito",
          "label": {
            "es": "Carrito",
            "en": "Cart"
          },
          "fields": {
            "note": {
              "type": "text",
              "max": 200
            }
          }
        }
      ]
    }
  ]
};

export default manifest;
