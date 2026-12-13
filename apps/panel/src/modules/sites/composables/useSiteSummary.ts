import { computed, onBeforeUnmount, ref, type Ref } from 'vue';
import { catalogService } from '@/modules/catalog';
import { locationsService } from '@/modules/locations';
import { ordersService } from '@/modules/orders';
import { paymentsService } from '@/modules/payments';
import { errorMessage } from '@/support/i18n';

export interface SummaryData {
  pendingOrders: number;
  /** Hay mas pedidos pendientes que los de la primera pagina. */
  pendingMore: boolean;
  products: number;
  productLimit: number | null;
  paymentMethods: number;
  places: number;
}
export type StepKey = 'publish' | 'product' | 'payment' | 'place';

/**
 * Datos del inicio de un sitio: pedidos por responder, productos, metodos de cobro y puntos de entrega.
 * Cada consulta vive aparte: si una falla las demas se muestran igual, y la respuesta de una carga vieja
 * (cambio de sitio o "reintentar") nunca pisa a la nueva.
 */
export function useSiteSummary(siteId: Ref<string>, published: Ref<boolean>) {
  const data = ref<SummaryData | null>(null);
  const loading = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;
  onBeforeUnmount(() => {
    alive = false;
  });

  async function load() {
    const mine = ++sequence;
    const id = siteId.value;
    loading.value = true;
    error.value = '';
    data.value = null;
    const [orders, items, methods, places] = await Promise.allSettled([
      ordersService.list(id, 'PENDING'),
      catalogService.list(id),
      paymentsService.list(id),
      locationsService.places(id),
    ]);
    if (!alive || mine !== sequence) return;
    const failed = [orders, items, methods, places].find((r) => r.status === 'rejected');
    if (failed && failed.status === 'rejected') error.value = errorMessage(failed.reason);
    else if (orders.status === 'fulfilled' && items.status === 'fulfilled' && methods.status === 'fulfilled' && places.status === 'fulfilled') {
      data.value = {
        pendingOrders: orders.value.items.length,
        pendingMore: orders.value.nextCursor !== null,
        products: items.value.total,
        productLimit: items.value.limit,
        paymentMethods: methods.value.filter((m) => m.active).length,
        places: places.value.items.length,
      };
    }
    loading.value = false;
  }

  const steps = computed<{ key: StepKey; done: boolean }[]>(() => [
    { key: 'publish', done: published.value },
    { key: 'product', done: (data.value?.products ?? 0) > 0 },
    { key: 'payment', done: (data.value?.paymentMethods ?? 0) > 0 },
    { key: 'place', done: (data.value?.places ?? 0) > 0 },
  ]);
  const progress = computed(() => Math.round((steps.value.filter((s) => s.done).length / steps.value.length) * 100));
  const nextStep = computed(() => steps.value.find((s) => !s.done) ?? null);

  return { data, loading, error, steps, progress, nextStep, load };
}
