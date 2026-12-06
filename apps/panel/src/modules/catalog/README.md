# catalog

Productos y servicios del sitio, dentro de la pestana «Productos» (`/sitios/:id/productos`, `nuevo`, `:itemId`).

- `useCatalog`: la lista. Solo vale la ultima carga; destacar, ocultar y borrar toman su candado por producto antes de esperar al API; lo que se ve es lo que devuelve el API.
- `useProductForm`: el formulario (alta y edicion). Guardar, subir foto y crear categoria toman candado antes de esperar; no se guarda mientras sube una foto.
- `utils/item-input.ts`: formulario -> pedido al API. Precios en la unidad menor de la moneda del sitio (CLP, USD o VES, que se elige en Ajustes); un producto sin precio solo con «a consultar».
- Las variantes no se editan aqui: al editar no se mandan, asi que se conservan.
- Pendiente: importar desde Excel (el API ya tiene `POST /catalog/items/bulk`, hasta 50 por carga).
