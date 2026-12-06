import { ref } from 'vue';
import { errorMessage } from '@/support/i18n';

/**
 * Candado por elemento para las acciones del admin (suspender, activar, destacar...): se toma ANTES de esperar al API,
 * asi un doble clic manda una sola peticion; si falla, queda el error y el candado se libera.
 */
export function useGuarded() {
  const busy = ref<string[]>([]);
  const error = ref('');

  async function guarded(id: string, action: () => Promise<void>, blocked = false): Promise<boolean> {
    if (blocked || busy.value.includes(id)) return false;
    busy.value = [...busy.value, id];
    error.value = '';
    try {
      await action();
      return true;
    } catch (e) {
      error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = busy.value.filter((other) => other !== id);
    }
  }
  return { busy, error, guarded };
}
