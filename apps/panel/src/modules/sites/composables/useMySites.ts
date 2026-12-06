import { onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

/** Mis sitios. `load` se puede repetir (reintentar); la respuesta de una carga vieja no pisa a la nueva. */
export function useMySites() {
  const sites = ref<Site[]>([]);
  const loading = ref(true);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const items = await sitesService.mine();
      if (alive && mine === sequence) sites.value = items;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }
  onMounted(load);
  onBeforeUnmount(() => {
    alive = false;
  });
  return { sites, loading, error, load };
}
