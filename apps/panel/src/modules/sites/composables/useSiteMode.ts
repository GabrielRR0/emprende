import { DEFAULT_MODE, THEME_MODES, type ThemeMode } from '@app/shared';
import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

export const SITE_MODES = THEME_MODES;

/**
 * Modo de color del sitio: ambos (lo escoge quien visita), solo claro o solo oscuro. Reglas que cuida:
 *  - se manda SOLO el modo (el API lo mezcla con el tema guardado: no pisa el color con una copia vieja);
 *  - el candado se toma ANTES de esperar al API (un doble clic manda un solo cambio);
 *  - lo que se muestra elegido es lo que el API devolvio: si falla, queda el anterior;
 *  - la respuesta de una carga vieja no pisa a la nueva.
 */
export function useSiteMode(siteId: string) {
  const site = ref<Site | null>(null);
  const current = ref<ThemeMode>(DEFAULT_MODE);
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
        current.value = found.theme.mode ?? DEFAULT_MODE;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function choose(kind: ThemeMode) {
    if (saving.value || loading.value || !site.value || kind === current.value) return;
    saving.value = true;
    saved.value = false;
    error.value = '';
    try {
      const updated = await sitesService.changeTheme(siteId, { mode: kind });
      if (alive) {
        site.value = updated;
        current.value = updated.theme.mode ?? DEFAULT_MODE;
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
