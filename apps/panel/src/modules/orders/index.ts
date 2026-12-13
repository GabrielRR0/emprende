// Unico punto de entrada del modulo orders (pedidos y reportes de pago de un sitio).
export { ordersService } from './services/orders.service';
export const ordersPages = {
  list: () => import('./components/OrdersPage.vue'),
  detail: () => import('./components/OrderDetailPage.vue'),
};
