import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { customersService, type Customer } from '../services/customers.service';

/**
 * Clientes del sitio (armados desde pedidos y mensajes), con busqueda. Reglas que cuida:
 *  - solo vale la ULTIMA busqueda o carga (escribir rapido no deja ver resultados de una busqueda anterior);
 *  - "ver mas" de una busqueda vieja se descarta y no duplica clientes.
 */
export function useCustomers(siteId: string) {
  const items = ref<Customer[]>([]);
  const q = ref('');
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
      const page = await customersService.customers(siteId, q.value.trim() || undefined);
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
      const page = await customersService.customers(siteId, q.value.trim() || undefined, nextCursor.value);
      if (!alive || mine !== sequence) return;
      const known = new Set(items.value.map((customer) => customer.id));
      items.value = [...items.value, ...page.items.filter((customer) => !known.has(customer.id))];
      nextCursor.value = page.nextCursor;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loadingMore.value = false;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, q, nextCursor, loading, loadingMore, error, load, more };
}
