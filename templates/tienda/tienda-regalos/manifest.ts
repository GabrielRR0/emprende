import type { TemplateManifest } from '@app/shared';

/** Manifiesto de "tienda-regalos" (categoria tienda). Ver README.md del paquete, "Manifiesto". */
const manifest: TemplateManifest = {
  "id": "tienda-regalos",
  "category": "tienda",
  "kind": "store",
  "name": {
    "es": "Tienda Regalos y fotos",
    "en": "Gifts Shop"
  },
  "description": {
    "es": "Tienda para arreglos, regalos y fotos personalizadas: tarjetas redondeadas, claro u oscuro y el color de tu marca.",
    "en": "Store for bouquets, custom gifts and photos: rounded cards, light or dark, in your brand color."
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
