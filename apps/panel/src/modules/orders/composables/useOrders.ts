import type { OrderStatus } from '@app/shared';
import { getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { errorMessage } from '@/support/i18n';
import { ordersService, type OrderSummary } from '../services/orders.service';

/**
 * Lista de pedidos de un sitio, con filtro por estado. Reglas que cuida:
 *  - solo vale la ULTIMA carga (cambiar el filtro rapido no deja ver pedidos del filtro anterior);
 *  - "ver mas" de una carga vieja se descarta y no duplica pedidos;
 *  - al cambiar el filtro se vuelve a la primera pagina.
 */
export function useOrders(siteId: string) {
  const items = ref<OrderSummary[]>([]);
  const status = ref<OrderStatus | ''>('');
  const nextCursor = ref<string | null>(null);
  const loading = ref(true);
  const loadingMore = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    loadingMore.value = false;
    error.value = '';
    try {
      const page = await ordersService.list(siteId, status.value || undefined);
      if (!alive || mine !== sequence) return;
      items.value = page.items;
      nextCursor.value = page.nextCursor;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function more() {
    if (loading.value || loadingMore.value || !nextCursor.value) return;
    const mine = sequence;
    loadingMore.value = true;
    try {
      const page = await ordersService.list(siteId, status.value || undefined, nextCursor.value);
      if (!alive || mine !== sequence) return;
      const known = new Set(items.value.map((order) => order.id));
      items.value = [...items.value, ...page.items.filter((order) => !known.has(order.id))];
      nextCursor.value = page.nextCursor;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loadingMore.value = false;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    watch(status, load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, status, nextCursor, loading, loadingMore, error, load, more };
}
