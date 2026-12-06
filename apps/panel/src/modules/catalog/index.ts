// Unico punto de entrada del modulo catalog (productos y servicios del sitio).
export const catalogPages = {
  list: () => import('./components/ProductsPage.vue'),
  form: () => import('./components/ProductFormPage.vue'),
};
