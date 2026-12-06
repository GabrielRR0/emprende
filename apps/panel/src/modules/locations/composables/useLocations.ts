import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { locationsService, type Listed, type Place, type PlaceInput, type Zone, type ZoneInput } from '../services/locations.service';

/**
 * Sedes y zonas de entrega de un sitio. Reglas que cuida:
 *  - `load` se puede repetir y solo vale la ULTIMA carga (una respuesta vieja no pisa a la nueva);
 *  - guardar o borrar toma el candado (`busy`) ANTES de esperar al API: un doble clic no repite la accion;
 *  - despues de cada cambio se recarga desde el API (la lista es lo que hay en el servidor, no lo que se supone).
 */
export function useLocations(siteId: string) {
  const places = ref<Listed<Place>>({ items: [], limit: null });
  const zones = ref<Listed<Zone>>({ items: [], limit: null });
  const loading = ref(true);
  const busy = ref(false);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const [p, z] = await Promise.all([locationsService.places(siteId), locationsService.zones(siteId)]);
      if (alive && mine === sequence) {
        places.value = p;
        zones.value = z;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  /** Corre una accion de escritura con el candado; devuelve true si salio bien. */
  async function write(action: () => Promise<unknown>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    try {
      await action();
    } catch (e) {
      error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = false;
    }
    await load();
    return true;
  }

  const savePlace = (id: string | null, input: PlaceInput) => write(() => (id ? locationsService.updatePlace(siteId, id, input) : locationsService.createPlace(siteId, input)));
  const removePlace = (id: string) => write(() => locationsService.removePlace(siteId, id));
  const saveZone = (id: string | null, input: ZoneInput) => write(() => (id ? locationsService.updateZone(siteId, id, input) : locationsService.createZone(siteId, input)));
  const removeZone = (id: string) => write(() => locationsService.removeZone(siteId, id));

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { places, zones, loading, busy, error, load, savePlace, removePlace, saveZone, removeZone };
}
