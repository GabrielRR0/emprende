import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AdminPlan, type PlanChanges } from '../services/admin.service';

/**
 * Planes y limites (admin). Reglas: solo vale la ultima carga; guardar toma el candado ANTES de esperar al API (un doble
 * clic guarda una vez); lo que se muestra es lo que devuelve el API; si falla (p. ej. pide 2FA reciente) queda el error y
 * el plan sigue como estaba.
 */
export function useAdminPlans() {
  const plans = ref<AdminPlan[]>([]);
  const loading = ref(true);
  const saving = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const list = await adminService.plans();
      if (alive && mine === sequence) plans.value = [...list].sort((a, b) => a.rank - b.rank);
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  /** Guarda los cambios de un plan y recarga la lista (otro plan pudo dejar de ser el predeterminado). */
  async function save(code: string, changes: PlanChanges): Promise<boolean> {
    if (saving.value || loading.value) return false;
    saving.value = true;
    error.value = '';
    try {
      await adminService.updatePlan(code, changes);
    } catch (e) {
      if (alive) error.value = errorMessage(e);
      return false;
    } finally {
      saving.value = false;
    }
    await load();
    return true;
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { plans, loading, saving, error, load, save };
}
