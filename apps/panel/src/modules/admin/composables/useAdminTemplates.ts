import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AdminTemplate } from '../services/admin.service';
import { useGuarded } from './useGuarded';

/** Catalogo de plantillas (admin): activar o destacar toma el candado de la plantilla antes de esperar y muestra lo que devuelve el API. */
export function useAdminTemplates() {
  const items = ref<AdminTemplate[]>([]);
  const loading = ref(true);
  const error = ref('');
  const lock = useGuarded();
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const list = await adminService.templates();
      if (alive && mine === sequence) items.value = list;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  const setFlags = (template: AdminTemplate, flags: { active?: boolean; featured?: boolean }) =>
    lock.guarded(
      template.id,
      async () => {
        const updated = await adminService.setTemplateFlags(template.id, flags);
        if (alive) items.value = items.value.map((other) => (other.id === template.id ? updated : other));
      },
      loading.value,
    );

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, loading, error, busy: lock.busy, actionError: lock.error, load, setFlags };
}
