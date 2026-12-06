import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { customersService, type Lead } from '../services/customers.service';

/**
 * Mensajes del formulario de contacto. Reglas que cuida:
 *  - solo vale la ULTIMA carga; "ver mas" de una carga vieja se descarta y no duplica mensajes;
 *  - marcar leido/no leido toma el candado del mensaje ANTES de esperar al API (un doble clic manda una sola peticion);
 *  - el mensaje y el contador de "sin leer" salen de lo que devuelve el API, no de una suposicion.
 */
export function useLeads(siteId: string) {
  const items = ref<Lead[]>([]);
  const unread = ref(0);
  const nextCursor = ref<string | null>(null);
  const loading = ref(true);
  const loadingMore = ref(false);
  const busy = ref<string[]>([]);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    loadingMore.value = false;
    error.value = '';
    try {
      const page = await customersService.leads(siteId);
      if (!alive || mine !== sequence) return;
      items.value = page.items;
      unread.value = page.unread;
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
      const page = await customersService.leads(siteId, nextCursor.value);
      if (!alive || mine !== sequence) return;
      const known = new Set(items.value.map((lead) => lead.id));
      items.value = [...items.value, ...page.items.filter((lead) => !known.has(lead.id))];
      nextCursor.value = page.nextCursor;
      unread.value = page.unread;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loadingMore.value = false;
    }
  }

  async function setRead(lead: Lead, read: boolean): Promise<boolean> {
    if (loading.value || busy.value.includes(lead.id) || lead.read === read) return false;
    busy.value = [...busy.value, lead.id];
    error.value = '';
    try {
      const updated = await customersService.setRead(siteId, lead.id, read);
      if (alive) {
        items.value = items.value.map((other) => (other.id === lead.id ? updated : other));
        unread.value = Math.max(0, unread.value + (updated.read ? -1 : 1));
      }
      return true;
    } catch (e) {
      if (alive) error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = busy.value.filter((id) => id !== lead.id);
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, unread, nextCursor, loading, loadingMore, busy, error, load, more, setRead };
}
