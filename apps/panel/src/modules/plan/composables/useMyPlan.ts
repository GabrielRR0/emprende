import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { sitesService, type Site } from '@/modules/sites';
import { errorMessage } from '@/support/i18n';
import { planService, type PlanList } from '../services/plan.service';

/** El plan del sitio y los planes que se ofrecen. Solo vale la ultima carga (una respuesta vieja no pisa a la nueva). */
export function useMyPlan(siteId: string) {
  const plans = ref<PlanList>({ items: [], billingEnabled: false });
  const site = ref<Site | null>(null);
  const loading = ref(true);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const [list, info] = await Promise.all([planService.list(), sitesService.get(siteId)]);
      if (alive && mine === sequence) {
        plans.value = { ...list, items: [...list.items].sort((a, b) => a.rank - b.rank) };
        site.value = info;
      }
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
  return { plans, site, loading, error, load };
}
