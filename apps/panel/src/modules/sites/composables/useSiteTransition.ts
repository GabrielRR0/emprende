import { DEFAULT_TRANSITION, THEME_TRANSITIONS, type ThemeTransition } from '@app/shared';
import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

export const SITE_TRANSITIONS = THEME_TRANSITIONS;

/**
 * Animacion al pasar de una pagina a otra del sitio. Reglas que cuida:
 *  - se manda SOLO la animacion (el API la mezcla con el tema guardado: no pisa el color con una copia vieja);
 *  - el candado se toma ANTES de esperar al API (un doble clic manda un solo cambio);
 *  - lo que se muestra elegido es lo que el API devolvio: si falla, queda la anterior;
 *  - la respuesta de una carga vieja no pisa a la nueva.
 */
export function useSiteTransition(siteId: string) {
  const site = ref<Site | null>(null);
  const current = ref<ThemeTransition>(DEFAULT_TRANSITION);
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
      if (alive && mine === sequence) {
        site.value = found;
        current.value = found.theme.transition ?? DEFAULT_TRANSITION;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function choose(kind: ThemeTransition) {
    if (saving.value || loading.value || !site.value || kind === current.value) return;
    saving.value = true;
    saved.value = false;
    error.value = '';
    try {
      const updated = await sitesService.changeTheme(siteId, { transition: kind });
      if (alive) {
        site.value = updated;
        current.value = updated.theme.transition ?? DEFAULT_TRANSITION;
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
  return { site, current, loading, saving, error, saved, load, choose };
}
