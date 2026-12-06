import type { Locale } from '@app/shared';
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

/**
 * Idiomas del sitio: el espanol siempre; el ingles lo enciende o apaga el dueno. Reglas que cuida:
 *  - el candado se toma ANTES de esperar al API (un doble clic manda un solo cambio);
 *  - si el API rechaza el cambio, el interruptor vuelve a lo que de verdad tiene el sitio;
 *  - la respuesta de una carga vieja no pisa a la nueva.
 */
export function useSiteLanguages(siteId: string) {
  const site = ref<Site | null>(null);
  const loading = ref(true);
  const saving = ref(false);
  const error = ref('');
  const saved = ref(false);
  let sequence = 0;
  let alive = true;

  const english = computed(() => site.value?.locales.includes('en') ?? false);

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

  async function setEnglish(enabled: boolean) {
    if (saving.value || !site.value || enabled === english.value) return;
    saving.value = true;
    saved.value = false;
    error.value = '';
    const locales: Locale[] = enabled ? ['es', 'en'] : ['es'];
    try {
      const updated = await sitesService.changeLocales(site.value.id, locales);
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
  return { site, english, loading, saving, error, saved, load, setEnglish };
}
