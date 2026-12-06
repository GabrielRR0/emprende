// Unico punto de entrada del modulo orders (pedidos y reportes de pago de un sitio).
export const ordersPages = {
  list: () => import('./components/OrdersPage.vue'),
  detail: () => import('./components/OrderDetailPage.vue'),
};
