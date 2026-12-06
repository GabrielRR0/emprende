import { CATALOG_LIMITS, isCurrency, type CurrencyCode, type LocalizedText } from '@app/shared';
import { getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { fromMinorUnits } from '@/lib/money';
import { absoluteUrl, contentService, sitesService, type Site } from '@/modules/sites';
import { errorMessage } from '@/support/i18n';
import { catalogService, type CatalogItem, type Category } from '../services/catalog.service';
import { buildItemInput, emptyForm, type ItemForm, type ItemProblem } from '../utils/item-input';

const formFrom = (item: CatalogItem, currency: CurrencyCode): ItemForm => ({
  kind: item.kind,
  name: { ...item.name },
  description: item.description ? { ...item.description } : { es: '' },
  price: item.price === null ? '' : fromMinorUnits(item.price, currency),
  consult: item.price === null,
  compareAtPrice: item.compareAtPrice === null ? '' : fromMinorUnits(item.compareAtPrice, currency),
  stock: item.stock === null ? '' : String(item.stock),
  featured: item.featured,
  categoryId: item.categoryId ?? '',
  images: [...item.images],
});

/**
 * Formulario de un producto o servicio (nuevo si `itemId` es null). Reglas que cuida:
 *  - guardar, subir foto y crear categoria toman su candado ANTES de esperar al API (un doble clic hace una sola cosa);
 *  - nada se guarda mientras se sube una foto o se carga el producto (se guardaria sin la foto o con datos a medias);
 *  - los campos que no sirven se marcan (`problems`) y no se manda nada al API;
 *  - la moneda es la del sitio y los precios viajan en su unidad menor.
 */
export function useProductForm(siteId: string, itemId: string | null) {
  const form = reactive<ItemForm>(emptyForm());
  const site = ref<Site | null>(null);
  const categories = ref<Category[]>([]);
  const images = reactive<Record<string, string>>({});
  const loading = ref(true);
  const saving = ref(false);
  const uploading = ref(false);
  const addingCategory = ref(false);
  const error = ref('');
  const problems = ref<ItemProblem[]>([]);
  let alive = true;
  let loaded = 0;

  const currency = (): CurrencyCode => (site.value && isCurrency(site.value.currency) ? site.value.currency : 'CLP');

  async function load() {
    const mine = ++loaded;
    loading.value = true;
    error.value = '';
    try {
      const [info, cats, pictures, item] = await Promise.all([
        sitesService.get(siteId),
        catalogService.categories(siteId),
        contentService.images(siteId).catch(() => []),
        itemId ? catalogService.one(siteId, itemId) : Promise.resolve(null),
      ]);
      if (!alive || mine !== loaded) return;
      site.value = info;
      categories.value = cats;
      for (const image of pictures) images[image.id] = absoluteUrl(image.urls.thumb);
      if (item) Object.assign(form, formFrom(item, isCurrency(info.currency) ? info.currency : 'CLP'));
    } catch (e) {
      if (alive && mine === loaded) error.value = errorMessage(e);
    } finally {
      if (alive && mine === loaded) loading.value = false;
    }
  }

  /** Guarda (crea o edita). Devuelve el producto guardado, o null si hay campos por corregir o fallo. */
  async function save(): Promise<CatalogItem | null> {
    if (saving.value || uploading.value || loading.value || !site.value) return null;
    const built = buildItemInput(form, currency());
    problems.value = built.problems;
    if (!built.input) return null;
    saving.value = true;
    error.value = '';
    try {
      return itemId ? await catalogService.update(siteId, itemId, built.input) : await catalogService.create(siteId, built.input);
    } catch (e) {
      if (alive) error.value = errorMessage(e);
      return null;
    } finally {
      saving.value = false;
    }
  }

  async function upload(file: File) {
    if (uploading.value || saving.value || form.images.length >= CATALOG_LIMITS.imagesPerItem) return;
    uploading.value = true;
    error.value = '';
    try {
      const image = await contentService.upload(siteId, file);
      if (!alive) return;
      images[image.id] = absoluteUrl(image.urls.thumb);
      form.images.push(image.id);
    } catch (e) {
      if (alive) error.value = errorMessage(e);
    } finally {
      uploading.value = false;
    }
  }

  const removeImage = (id: string) => {
    form.images = form.images.filter((other) => other !== id);
  };
  const makeMain = (id: string) => {
    form.images = [id, ...form.images.filter((other) => other !== id)];
  };

  /** Crea una categoria y la deja elegida. */
  async function addCategory(name: LocalizedText) {
    const es = name.es.trim();
    if (addingCategory.value || !es || es.length > CATALOG_LIMITS.categoryNameMax) return false;
    addingCategory.value = true;
    error.value = '';
    try {
      const created = await catalogService.createCategory(siteId, { es });
      if (alive) {
        categories.value = [...categories.value, created];
        form.categoryId = created.id;
      }
      return true;
    } catch (e) {
      if (alive) error.value = errorMessage(e);
      return false;
    } finally {
      addingCategory.value = false;
    }
  }

  /** Deja el formulario vacio (para "Guardar y agregar otro"); conserva el tipo y la categoria. */
  function reset() {
    const { kind, categoryId } = form;
    Object.assign(form, emptyForm(), { kind, categoryId });
    problems.value = [];
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { form, site, categories, images, loading, saving, uploading, addingCategory, error, problems, load, save, upload, removeImage, makeMain, addCategory, reset };
}
