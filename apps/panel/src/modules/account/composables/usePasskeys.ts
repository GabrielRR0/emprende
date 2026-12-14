import { onBeforeUnmount, ref } from 'vue';
import { createPasskey, passkeyMessage } from '@/modules/auth';
import { errorMessage, i18n } from '@/support/i18n';
import { passkeysService, type Passkey } from '../services/passkeys.service';

/**
 * Mis llaves de acceso. Reglas que cuida:
 *  - agregar y quitar toman el candado ANTES de esperar: un doble clic no abre dos avisos del dispositivo ni quita dos veces;
 *  - la lista se pide con un numero de secuencia: si llega tarde una respuesta vieja, no pisa a la nueva;
 *  - los fallos del dispositivo (cancelar el aviso, llave repetida) se explican; los del API salen por su codigo.
 */
export function usePasskeys() {
  const items = ref<Passkey[]>([]);
  const loading = ref(false);
  const busy = ref(false);
  const error = ref('');
  const notice = ref('');
  let sequence = 0;
  let alive = true;
  onBeforeUnmount(() => (alive = false));

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    try {
      const result = await passkeysService.list();
      if (alive && mine === sequence) items.value = result.items;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function run(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    notice.value = '';
    try {
      await action();
      return true;
    } catch (e) {
      error.value = passkeyMessage(e);
      return false;
    } finally {
      busy.value = false;
    }
  }

  const add = (input: { label: string; password?: string }) =>
    run(async () => {
      const options = await passkeysService.registerOptions(input.password);
      const credential = await createPasskey(options);
      await passkeysService.registerVerify(credential, input.label.trim() || undefined);
      notice.value = i18n.global.t('passkey.added');
      await load();
    });

  const remove = (id: string) =>
    run(async () => {
      await passkeysService.remove(id);
      await load();
    });

  return { items, loading, busy, error, notice, load, add, remove };
}
