import { getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AdminSite } from '../services/admin.service';
import { useGuarded } from './useGuarded';

export type SiteFilter = '' | 'suspended' | 'published' | 'draft';

/**
 * Sitios de la plataforma (admin). Reglas: solo vale la ultima carga; "ver mas" de una carga vieja se descarta y no
 * duplica; suspender o reactivar toma el candado del sitio antes de esperar y muestra lo que devuelve el API.
 */
export function useAdminSites() {
  const items = ref<AdminSite[]>([]);
  const q = ref('');
  const filter = ref<SiteFilter>('');
  const nextCursor = ref<string | null>(null);
  const loading = ref(true);
  const loadingMore = ref(false);
  const error = ref('');
  const lock = useGuarded();
  let sequence = 0;
  let alive = true;

  const params = (after?: string) => ({
    q: q.value.trim() || undefined,
    suspended: filter.value === 'suspended' ? true : undefined,
    status: filter.value === 'published' ? 'PUBLISHED' : filter.value === 'draft' ? 'DRAFT' : undefined,
    after,
  });

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    loadingMore.value = false;
    error.value = '';
    try {
      const page = await adminService.sites(params());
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
      const page = await adminService.sites(params(nextCursor.value));
      if (!alive || mine !== sequence) return;
      const known = new Set(items.value.map((site) => site.id));
      items.value = [...items.value, ...page.items.filter((site) => !known.has(site.id))];
      nextCursor.value = page.nextCursor;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loadingMore.value = false;
    }
  }

  const setSuspension = (site: AdminSite, suspended: boolean, reason?: string) =>
    lock.guarded(
      site.id,
      async () => {
        const updated = await adminService.setSuspension(site.id, suspended, reason?.trim() || undefined);
        if (alive) items.value = items.value.map((other) => (other.id === site.id ? updated : other));
      },
      loading.value,
    );

  if (getCurrentInstance()) {
    onMounted(load);
    watch(filter, load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, q, filter, nextCursor, loading, loadingMore, error, busy: lock.busy, actionError: lock.error, load, more, setSuspension };
}
