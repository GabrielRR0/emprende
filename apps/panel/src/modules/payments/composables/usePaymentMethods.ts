import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { paymentsService, type PaymentMethod, type PaymentMethodInput, type PaymentType } from '../services/payments.service';

/**
 * Metodos de cobro de un sitio. Reglas que cuida:
 *  - `load` se puede repetir y solo vale la ULTIMA carga;
 *  - guardar, activar y borrar toman el candado (`busy`) ANTES de esperar al API: un doble clic no repite la accion;
 *  - despues de cada cambio se recarga la lista real del API.
 */
export function usePaymentMethods(siteId: string) {
  const types = ref<PaymentType[]>([]);
  const methods = ref<PaymentMethod[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const [t, m] = await Promise.all([paymentsService.types(siteId), paymentsService.list(siteId)]);
      if (alive && mine === sequence) {
        types.value = t;
        methods.value = m;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function write(action: () => Promise<unknown>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    try {
      await action();
    } catch (e) {
      error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = false;
    }
    await load();
    return true;
  }

  /** Sin `id` crea un metodo del tipo `typeCode`; con `id` edita (el tipo no cambia). */
  const save = (id: string | null, typeCode: string, input: PaymentMethodInput) =>
    write(() => (id ? paymentsService.update(siteId, id, input) : paymentsService.create(siteId, typeCode, input)));
  const setActive = (method: PaymentMethod, active: boolean) => write(() => paymentsService.update(siteId, method.id, { active }));
  const remove = (id: string) => write(() => paymentsService.remove(siteId, id));

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { types, methods, loading, busy, error, load, save, setActive, remove };
}
