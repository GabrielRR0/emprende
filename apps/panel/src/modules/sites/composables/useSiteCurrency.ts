import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

/** Monedas que ofrece el panel (el API acepta mas, pero estas son las que se usan hoy). */
export const SITE_CURRENCIES = ['CLP', 'USD', 'VES'] as const;

/**
 * Moneda del sitio. Reglas que cuida (igual que los idiomas):
 *  - el candado se toma ANTES de esperar al API (un doble clic manda un solo cambio);
 *  - si el API rechaza el cambio (p. ej. pedidos abiertos), la moneda mostrada vuelve a la real del sitio;
 *  - la respuesta de una carga vieja no pisa a la nueva.
 */
export function useSiteCurrency(siteId: string) {
  const site = ref<Site | null>(null);
  const loading = ref(true);
  const saving = ref(false);
  const error = ref('');
  const saved = ref(false);
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const found = await sitesService.get(siteId);
      if (alive && mine === sequence) site.value = found;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function setCurrency(currency: string) {
    if (saving.value || !site.value || currency === site.value.currency) return;
    saving.value = true;
    saved.value = false;
    error.value = '';
    try {
      const updated = await sitesService.changeCurrency(site.value.id, currency);
      if (alive) {
        site.value = updated;
        saved.value = true;
      }
    } catch (e) {
      if (alive) error.value = errorMessage(e);
    } finally {
      saving.value = false;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { site, loading, saving, error, saved, load, setCurrency };
}
