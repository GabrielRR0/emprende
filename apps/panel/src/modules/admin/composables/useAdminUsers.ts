import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AdminUser } from '../services/admin.service';
import { useGuarded } from './useGuarded';

/**
 * Usuarios de la plataforma (admin), por paginas. Reglas: solo vale la ultima carga; si la pagina pedida quedo fuera de
 * rango (p. ej. se borraron usuarios) se vuelve a la ultima que existe; cambiar el estado de una cuenta toma el candado
 * de esa cuenta antes de esperar y muestra lo que devuelve el API.
 */
export function useAdminUsers() {
  const items = ref<AdminUser[]>([]);
  const q = ref('');
  const status = ref<'' | 'ACTIVE' | 'SUSPENDED'>('');
  const page = ref(1);
  const total = ref(0);
  const limit = ref(20);
  const loading = ref(true);
  const error = ref('');
  const lock = useGuarded();
  let sequence = 0;
  let alive = true;
  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / limit.value)));

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const result = await adminService.users({ q: q.value.trim() || undefined, status: status.value || undefined, page: page.value });
      if (!alive || mine !== sequence) return;
      total.value = result.total;
      limit.value = result.limit;
      const last = Math.max(1, Math.ceil(result.total / result.limit));
      if (page.value > last) {
        // Fuera de rango: la lista vino vacia solo porque la pagina ya no existe.
        page.value = last;
        await load();
        return;
      }
      items.value = result.items;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  /** Buscar o filtrar vuelve a la primera pagina. */
  function search() {
    page.value = 1;
    return load();
  }
  const goTo = (next: number) => {
    page.value = Math.min(Math.max(1, next), pageCount.value);
    return load();
  };

  const setStatus = (user: AdminUser, next: AdminUser['status'], reason?: string) =>
    lock.guarded(
      user.id,
      async () => {
        const result = await adminService.setUserStatus(user.id, next, reason?.trim() || undefined);
        if (alive) items.value = items.value.map((other) => (other.id === user.id ? { ...other, status: result.status } : other));
      },
      loading.value,
    );

  if (getCurrentInstance()) {
    onMounted(load);
    watch(status, search);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, q, status, page, total, pageCount, loading, error, busy: lock.busy, actionError: lock.error, load, search, goTo, setStatus };
}
