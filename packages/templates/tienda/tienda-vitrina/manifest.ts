import type { TemplateManifest } from '@app/shared';

/** Manifiesto de "tienda-vitrina" (categoria tienda). Ver README.md del paquete, "Manifiesto". */
const manifest: TemplateManifest = {
  "id": "tienda-vitrina",
  "category": "tienda",
  "kind": "store",
  "name": {
    "es": "Tienda Vitrina",
    "en": "Showcase Shop"
  },
  "description": {
    "es": "Tienda en cuadrícula con fotos grandes: ideal para productos que se venden por su aspecto (ropa, artesanía, postres).",
    "en": "Photo-first grid store: ideal for products that sell on looks (clothing, crafts, desserts)."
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
