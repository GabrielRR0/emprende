// Unico punto de entrada del modulo catalog (productos y servicios del sitio).
export { catalogService } from './services/catalog.service';
export const catalogPages = {
  list: () => import('./components/ProductsPage.vue'),
  form: () => import('./components/ProductFormPage.vue'),
  /** Editor de la pagina del sitio con los productos para elegir los destacados. */
  content: () => import('./components/ContentWithProducts.vue'),
};
