import type { SiteTheme } from '@app/shared';
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { isHexColor } from '@/support/appearance';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

/**
 * Color de marca del sitio: solo lo elige quien administra el sitio (las visitas solo cambian entre claro y oscuro).
 * Reglas que cuida:
 *  - solo un #rrggbb valido se guarda (lo demas ni llega al API);
 *  - el candado se toma ANTES de esperar al API (un doble clic manda un solo cambio);
 *  - si el API rechaza el cambio, el color guardado no cambia en pantalla;
 *  - la respuesta de una carga vieja no pisa a la nueva, ni una carga tardia pisa un color que se esta eligiendo.
 */
export function useSiteBrand(siteId: string) {
  const site = ref<Site | null>(null);
  const color = ref('');
  const loading = ref(true);
  const saving = ref(false);
  const error = ref('');
  const saved = ref(false);
  let sequence = 0;
  let alive = true;

  const valid = computed(() => isHexColor(color.value));
  const dirty = computed(() => !!site.value && valid.value && color.value.toLowerCase() !== site.value.theme.primary.toLowerCase());

  function pick(value: string) {
    color.value = value.startsWith('#') || value === '' ? value : `#${value}`;
    saved.value = false;
  }

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const found = await sitesService.get(siteId);
      if (alive && mine === sequence) {
        site.value = found;
        if (!dirty.value) color.value = found.theme.primary;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function save() {
    if (saving.value || !site.value || !dirty.value) return;
    saving.value = true;
    saved.value = false;
    error.value = '';
    const theme: SiteTheme = { ...site.value.theme, primary: color.value.toLowerCase() };
    try {
      const updated = await sitesService.changeTheme(site.value.id, theme);
      if (alive) {
        site.value = updated;
        color.value = updated.theme.primary;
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
  return { site, color, loading, saving, error, saved, valid, dirty, pick, load, save };
}
