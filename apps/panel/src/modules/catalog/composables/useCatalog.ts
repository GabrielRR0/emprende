import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { contentService, absoluteUrl, sitesService, type Site } from '@/modules/sites';
import { errorMessage } from '@/support/i18n';
import { catalogService, type CatalogItem, type Category } from '../services/catalog.service';

export type CatalogFilter = 'all' | 'featured' | 'hidden';

/**
 * Lista de productos y servicios de un sitio. Reglas que cuida:
 *  - `load` se puede repetir y solo vale la ULTIMA carga; "ver mas" de una carga vieja se descarta;
 *  - destacar, ocultar y borrar toman su candado (por producto) ANTES de esperar al API: un doble clic manda una sola peticion;
 *  - lo que se muestra es la respuesta del API (no una suposicion): si falla, el producto sigue como estaba;
 *  - mientras carga no se puede cambiar nada (una carga vieja no pisaria el cambio nuevo).
 */
export function useCatalog(siteId: string) {
  const items = ref<CatalogItem[]>([]);
  const total = ref(0);
  const limit = ref<number | null>(null);
  const nextCursor = ref<string | null>(null);
  const categories = ref<Category[]>([]);
  const site = ref<Site | null>(null);
  const images = reactive<Record<string, string>>({});
  const filter = ref<CatalogFilter>('all');
  const loading = ref(true);
  const loadingMore = ref(false);
  const busy = ref<string[]>([]);
  const error = ref('');
  let sequence = 0;
  let alive = true;

  const featuredCount = computed(() => items.value.filter((item) => item.featured).length);
  const visibleItems = computed(() =>
    items.value.filter((item) => (filter.value === 'featured' ? item.featured : filter.value === 'hidden' ? !item.visible : true)),
  );
  const full = computed(() => limit.value !== null && total.value >= limit.value);

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    loadingMore.value = false;
    error.value = '';
    try {
      const [page, cats, info, pictures] = await Promise.all([
        catalogService.list(siteId),
        catalogService.categories(siteId),
        sitesService.get(siteId),
        contentService.images(siteId).catch(() => []),
      ]);
      if (!alive || mine !== sequence) return;
      items.value = page.items;
      total.value = page.total;
      limit.value = page.limit;
      nextCursor.value = page.nextCursor;
      categories.value = cats;
      site.value = info;
      for (const image of pictures) images[image.id] = absoluteUrl(image.urls.thumb);
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function more() {
    if (loading.value || loadingMore.value || !nextCursor.value) return;
    const mine = sequence;
    loadingMore.value = true;
    try {
      const page = await catalogService.list(siteId, nextCursor.value);
      if (!alive || mine !== sequence) return;
      const known = new Set(items.value.map((item) => item.id));
      items.value = [...items.value, ...page.items.filter((item) => !known.has(item.id))];
      nextCursor.value = page.nextCursor;
      total.value = page.total;
      limit.value = page.limit;
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loadingMore.value = false;
    }
  }

  /** Corre una accion sobre UN producto con su candado; devuelve true si salio bien. */
  async function guarded(id: string, action: () => Promise<void>): Promise<boolean> {
    if (loading.value || busy.value.includes(id)) return false;
    busy.value = [...busy.value, id];
    error.value = '';
    try {
      await action();
      return true;
    } catch (e) {
      if (alive) error.value = errorMessage(e);
      return false;
    } finally {
      busy.value = busy.value.filter((other) => other !== id);
    }
  }

  const change = (id: string, patch: { featured?: boolean; visible?: boolean }) =>
    guarded(id, async () => {
      const updated = await catalogService.update(siteId, id, patch);
      if (alive) items.value = items.value.map((item) => (item.id === id ? updated : item));
    });

  const remove = (id: string) =>
    guarded(id, async () => {
      await catalogService.remove(siteId, id);
      if (alive) {
        items.value = items.value.filter((item) => item.id !== id);
        total.value = Math.max(0, total.value - 1);
      }
    });

  const toggleFeatured = (item: CatalogItem) => change(item.id, { featured: !item.featured });
  const toggleVisible = (item: CatalogItem) => change(item.id, { visible: !item.visible });

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { items, visibleItems, total, limit, full, featuredCount, nextCursor, categories, site, images, filter, loading, loadingMore, busy, error, load, more, toggleFeatured, toggleVisible, remove };
}
