import type { TemplateManifest } from '@app/shared';

/** Manifiesto de "tienda-lista" (categoria tienda). Ver README.md del paquete, "Manifiesto". */
const manifest: TemplateManifest = {
  "id": "tienda-lista",
  "category": "tienda",
  "kind": "store",
  "name": {
    "es": "Tienda Lista",
    "en": "List Shop"
  },
  "description": {
    "es": "Tienda en lista compacta con foto pequeña: ideal para catálogos largos y precios claros (ferretería, repuestos, almacén).",
    "en": "Compact list store with small photos: ideal for long catalogs and clear prices (hardware, parts, groceries)."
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
