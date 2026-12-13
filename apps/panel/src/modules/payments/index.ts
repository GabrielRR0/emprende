// Unico punto de entrada del modulo payments (metodos de cobro del emprendedor).
export { paymentsService } from './services/payments.service';
export const paymentsPages = {
  list: () => import('./components/PaymentMethodsPage.vue'),
};
