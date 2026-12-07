# tienda-belleza (categoria tienda)

Tienda en cuadrícula con fotos grandes: crema elegante de AUREA (productos-belleza): tarjetas con arco, carrito como tarjetas y pie oscuro.

## Como funciona

- Es la tienda de un sitio: `/tienda` (catalogo), `/tienda/producto/<slug>`, `/tienda/carrito` y `/pedido/<token>`. Las
  pinta apps/sites solo si el sitio tiene tienda (`site.store`); el menu y el resto de paginas son los del sitio.
- Las partes con interaccion son las islas de `@app/store-kit/vue` (`CatalogGrid`, `AddToCart`, `CartView`,
  `OrderStatus`). Hablan con `/store-api` (mismo origen): la plantilla no llama al API ni guarda estado.
- La ficha de producto va en HTML (nombre, precio, descripcion y foto) para Google; solo "agregar al carrito" se hidrata.
- Las islas no traen estilos: todo el aspecto (`.sk-*`) esta en `theme.css`, que es lo que distingue a esta plantilla de
  `tienda-lista`.
- Hidratacion: todas las islas con `client:visible` (el carrito y el pedido son el contenido de su pagina, asi que cargan al instante).

## Como se edita

- Paginas: `pages/<pagina>.astro` solo compone secciones (maximo 40 lineas).
- Textos fijos: `i18n/es.json` (principal) y `i18n/en.json` (mismas claves); los de las islas viven en store-kit.
- Probar: `pnpm template:dev tienda-belleza`. Validar: `pnpm template:check tienda-belleza`.
