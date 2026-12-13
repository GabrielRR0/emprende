import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type Setting } from '../services/admin.service';
import { useGuarded } from './useGuarded';

/** Clave del interruptor de cobro: `true` = se cobra, `false` o sin valor = beta (no se cobra). */
export const BILLING_KEY = 'billing.enabled';

/** Clave de como se abren los sitios: `path` (/s/<slug>, sin dominio) o `subdomain` (<slug>.dominio). Sin valor rige `path`. */
export const ADDRESS_MODE_KEY = 'sites.addressMode';
export type AddressMode = 'path' | 'subdomain';

/**
 * Ajustes de la plataforma (admin). Reglas: solo vale la ultima carga; guardar, borrar y el interruptor de cobro toman el
 * candado de su clave antes de esperar; se muestra lo que devuelve el API (un secreto nunca vuelve completo); la prueba de
 * correo no se repite mientras corre.
 */
export function useAdminSettings() {
  const settings = ref<Setting[]>([]);
  const loading = ref(true);
  const error = ref('');
  const mail = ref<{ ok: boolean; to: string; error: string | null } | null>(null);
  const testing = ref(false);
  const lock = useGuarded();
  let sequence = 0;
  let alive = true;

  const billingOn = computed(() => settings.value.find((setting) => setting.key === BILLING_KEY)?.value === 'true');

  const addressMode = computed<AddressMode>(() => (settings.value.find((setting) => setting.key === ADDRESS_MODE_KEY)?.value === 'subdomain' ? 'subdomain' : 'path'));

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const list = await adminService.settings();
      if (alive && mine === sequence) settings.value = list;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  const replace = (updated: Setting) => {
    if (alive) settings.value = settings.value.map((setting) => (setting.key === updated.key ? updated : setting));
  };
  const save = (key: string, value: string) => lock.guarded(key, async () => replace(await adminService.setSetting(key, value.trim())), loading.value);
  const remove = (key: string) => lock.guarded(key, async () => replace(await adminService.removeSetting(key)), loading.value);
  const setBilling = (enabled: boolean) => save(BILLING_KEY, enabled ? 'true' : 'false');
  /** Elegir el modo ya elegido no llama al API; el candado de la clave evita un doble guardado. */
  const setAddressMode = (mode: AddressMode) => (mode === addressMode.value ? Promise.resolve(false) : save(ADDRESS_MODE_KEY, mode));

  async function testMail() {
    if (testing.value) return;
    testing.value = true;
    mail.value = null;
    lock.error.value = '';
    try {
      const result = await adminService.testMail();
      if (alive) mail.value = result;
    } catch (e) {
      if (alive) lock.error.value = errorMessage(e);
    } finally {
      testing.value = false;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { settings, loading, error, busy: lock.busy, actionError: lock.error, billingOn, addressMode, mail, testing, load, save, remove, setBilling, setAddressMode, testMail };
}
