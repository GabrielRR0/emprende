// Unico punto de entrada del modulo payments (metodos de cobro del emprendedor).
export const paymentsPages = {
  list: () => import('./components/PaymentMethodsPage.vue'),
};
