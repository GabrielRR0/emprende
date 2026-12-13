import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { adminService, type AdminStats } from '../services/admin.service';

/** Resumen del servicio (admin): cada carga cancela a la anterior (gana la ultima) y un error no borra lo que ya se veia. */
export function useAdminStats() {
  const stats = ref<AdminStats | null>(null);
  const loading = ref(true);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const data = await adminService.stats();
      if (alive && mine === sequence) stats.value = data;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { stats, loading, error, load };
}
