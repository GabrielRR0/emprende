import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AuditEntry } from '../services/admin.service';

/** Auditoria por paginas. Solo vale la ultima consulta; una pagina fuera de rango vuelve a la ultima que existe; filtrar vuelve a la primera. */
export function useAuditLog() {
  const items = ref<AuditEntry[]>([]);
  const action = ref('');
  const resource = ref('');
  const page = ref(1);
  const total = ref(0);
  const limit = ref(50);
  const loading = ref(true);
  const error = ref('');
  let sequence = 0;
  let alive = true;
  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / limit.value)));

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const result = await adminService.audit({ action: action.value.trim() || undefined, resource: resource.value.trim() || undefined, page: page.value });
      if (!alive || mine !== sequence) return;
      total.value = result.total;
      limit.value = result.limit;
      const last = Math.max(1, Math.ceil(result.total / result.limit));
      if (page.value > last) {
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

  function search() {
    page.value = 1;
    return load();
  }
  const goTo = (next: number) => {
    page.value = Math.min(Math.max(1, next), pageCount.value);
    return load();
  };

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, action, resource, page, total, pageCount, loading, error, load, search, goTo };
}
