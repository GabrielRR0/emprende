import { computed, getCurrentInstance, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { isCurrency, slugProblem, SITE_CATEGORIES, normalizeSlug, type CurrencyCode, type ItemKind, type TemplateCategory, type ThemeMode } from '@app/shared';
import { catalogService } from '@/modules/catalog';
import { toMinorUnits } from '@/lib/money';
import { createLatest } from '@/lib/latest';
import { errorMessage } from '@/support/i18n';
import { contentService } from '../services/content.service';
import { sitesService, type Site, type TemplateSummary } from '../services/sites.service';
import { slugFromName } from '../utils/slug-suggestion';

export type SlugState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'free'; url: string | null } | { kind: 'problem'; problem: string };

/** Pasos: 0 bienvenida (solo la primera vez), 1 tipo, 2 nombre, 3 diseño, 4 estilo, 5 producto, 6 contacto, 7 publicar, 8 listo. */
export const LAST_STEP = 8;
export const TOTAL_STEPS = 7;
export interface Added {
  id: string;
  name: string;
  price: string;
}
export interface Handoff {
  /** Tiene sentido ir directo a Ubicaciones: dijo que retira o entrega en puntos o zonas. */
  places: boolean;
}

/** "+56 9 1234 5678" -> enlace de WhatsApp, o null si no parece un numero (de 8 a 15 digitos). */
export function whatsappLink(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
}

/**
 * Estado del recorrido guiado "crea tu sitio". Reglas que cuida:
 *  - la direccion sigue al nombre hasta que la persona la edita, y la disponibilidad responde a la ULTIMA escrita;
 *  - el sitio se crea UNA sola vez (al salir del paso del diseño): volver y seguir solo cambia lo que cambio;
 *  - cada accion toma el candado (`busy`) ANTES de esperar al API: un doble clic no repite nada ni crea dos productos;
 *  - si falla algo despues de crear el sitio, el sitio queda guardado y se reintenta solo lo que falto;
 *  - la lista de plantillas solo vale si llega la ULTIMA peticion.
 */
export function useCreateSite(onDone: (site: Site, handoff: Handoff) => void, first = false) {
  const step = ref(first ? 0 : 1);
  const form = reactive({
    name: '',
    slug: '',
    category: null as TemplateCategory | null,
    templateId: '',
    storeTemplateId: '',
    color: '#7c3aed',
    mode: 'both' as ThemeMode,
    whatsapp: '',
    pickup: false,
    delivery: false,
    productName: '',
    productPrice: '',
  });
  const slugTouched = ref(false);
  const slugState = ref<SlugState>({ kind: 'idle' });
  const all = ref<TemplateSummary[]>([]);
  const templatesLoaded = ref(false);
  const templatesLoading = ref(false);
  const showAll = ref(false);
  const site = ref<Site | null>(null);
  const products = ref<Added[]>([]);
  const busy = ref(false);
  const error = ref('');
  const slugLatest = createLatest();
  const templatesLatest = createLatest();
  let debounce: ReturnType<typeof setTimeout> | undefined;

  watch(
    () => form.name,
    (name) => {
      if (!slugTouched.value) form.slug = slugFromName(name);
    },
  );

  watch(
    () => form.slug,
    (slug) => {
      clearTimeout(debounce);
      slugLatest.cancel();
      const normalized = normalizeSlug(slug);
      if (!normalized) {
        slugState.value = { kind: 'idle' };
        return;
      }
      const local = slugProblem(normalized);
      if (local) {
        slugState.value = { kind: 'problem', problem: local };
        return;
      }
      slugState.value = { kind: 'checking' };
      debounce = setTimeout(async () => {
        try {
          const result = await slugLatest.run((signal) => sitesService.slugCheck(normalized, signal));
          if (result.stale) return;
          slugState.value = result.value.available ? { kind: 'free', url: result.value.url ?? null } : { kind: 'problem', problem: result.value.problem ?? '' };
        } catch (e) {
          slugState.value = { kind: 'problem', problem: errorMessage(e) };
        }
      }, 350);
    },
  );

  /** Elegir el tipo de negocio deja elegida la primera plantilla gratis de ese tipo (se puede cambiar en el paso del diseño). */
  const sitesOf = (category: TemplateCategory | null) => all.value.filter((tpl) => tpl.kind === 'site' && tpl.category === category && tpl.minPlan === null);
  function pickCategory(category: TemplateCategory) {
    if (site.value) return;
    form.category = category;
    showAll.value = false;
    form.templateId = sitesOf(category)[0]?.id ?? '';
  }
  async function loadTemplates() {
    if (templatesLoaded.value || templatesLoading.value) return;
    templatesLoading.value = true;
    try {
      const result = await templatesLatest.run((signal) => sitesService.templates(undefined, signal));
      if (result.stale) return;
      all.value = result.value;
      templatesLoaded.value = true;
      if (form.category && !form.templateId) form.templateId = sitesOf(form.category)[0]?.id ?? '';
    } catch (e) {
      error.value = errorMessage(e);
    } finally {
      templatesLoading.value = false;
    }
  }

  const sites = computed(() => all.value.filter((tpl) => tpl.kind === 'site' && (showAll.value || tpl.category === form.category)));
  /** Cuantas plantillas de sitio hay en total (lo que muestra "ver todos"). */
  const siteTemplateCount = computed(() => all.value.filter((tpl) => tpl.kind === 'site').length);
  const stores = computed(() => all.value.filter((tpl) => tpl.kind === 'store' && tpl.minPlan === null));
  /** La tienda con carrito tiene sentido para quien vende productos. */
  const wantsStore = computed(() => form.category === 'productos');
  /** Elegir una plantilla de otro tipo (con "ver todos") cambia tambien el tipo de negocio: nunca se crea un sitio con plantilla ajena. */
  function pickTemplate(tpl: TemplateSummary) {
    if (tpl.minPlan !== null || (site.value && tpl.category !== site.value.category)) return;
    form.templateId = tpl.id;
    form.category = tpl.category;
  }
  const toggleAll = () => {
    if (!site.value) showAll.value = !showAll.value;
  };

  const currency = (): CurrencyCode => (site.value && isCurrency(site.value.currency) ? site.value.currency : 'CLP');
  const itemKind = (): ItemKind => (site.value?.category === 'servicios' ? 'SERVICE' : 'PRODUCT');
  const priceMinor = () => toMinorUnits(form.productPrice, currency());
  const canAddProduct = computed(() => !busy.value && form.productName.trim().length >= 2 && priceMinor() !== null);

  const canNext = computed(() => {
    if (busy.value) return false;
    switch (step.value) {
      case 0:
        return true;
      case 1:
        return form.category !== null;
      case 2:
        return form.name.trim().length >= 2 && slugState.value.kind === 'free';
      case 3:
        return form.templateId !== '' && !templatesLoading.value;
      case 4:
        return /^#[0-9a-fA-F]{6}$/.test(form.color);
      case 5:
        return products.value.length > 0;
      case 6:
        return whatsappLink(form.whatsapp) !== null;
      default:
        return step.value === 7;
    }
  });
  /** Despues de crear el sitio ya no se vuelve al nombre ni al tipo: eso se cambia en Ajustes. */
  const canBack = computed(() => !busy.value && step.value > 1 && step.value < LAST_STEP && !(site.value && step.value <= 3));

  const editSlug = (value: string) => {
    slugTouched.value = true;
    form.slug = value;
  };

  let lastCode = '';

  /** Corre una escritura con el candado puesto desde antes de esperar. Devuelve true si salio bien. */
  async function write(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    lastCode = '';
    try {
      await action();
      return true;
    } catch (e) {
      error.value = errorMessage(e);
      lastCode = (e as { code?: string }).code ?? '';
      return false;
    } finally {
      busy.value = false;
    }
  }

  async function saveDesign() {
    if (!form.category) return;
    if (!site.value) {
      site.value = await sitesService.create({ name: form.name.trim(), slug: normalizeSlug(form.slug), category: form.category, templateId: form.templateId, locales: ['es'] });
    } else if (site.value.templateId !== form.templateId) {
      site.value = await sitesService.changeTemplate(site.value.id, form.templateId);
    }
    const wanted = wantsStore.value && form.storeTemplateId ? form.storeTemplateId : null;
    if (site.value.storeTemplateId !== wanted && (wanted !== null || site.value.storeTemplateId !== null)) {
      site.value = await sitesService.changeStoreTemplate(site.value.id, wanted);
    }
  }

  async function saveWhatsapp() {
    const link = whatsappLink(form.whatsapp);
    if (!site.value || !link) return;
    const content = await contentService.read(site.value.id);
    const section = content.pages.find((page) => page.key === 'contacto')?.sections.find((s) => s.key === 'contacto');
    // Se conserva lo demas de la seccion: guardar reemplaza todo el contenido de la seccion.
    if (section && 'whatsapp' in section.fields) await contentService.saveSection(site.value.id, 'contacto', 'contacto', { ...section.content, whatsapp: link });
  }

  async function next() {
    if (!canNext.value) return;
    const current = step.value;
    if (current === 3) {
      const ok = await write(saveDesign);
      if (!ok) {
        // Otra persona pudo tomar la direccion mientras se elegia el diseño: se vuelve al paso del nombre.
        if (!site.value && lastCode === 'SLUG_TAKEN') {
          slugState.value = { kind: 'problem', problem: error.value };
          step.value = 2;
        }
        return;
      }
    } else if (current === 4) {
      if (!site.value) return;
      const id = site.value.id;
      if (!(await write(async () => void (site.value = await sitesService.changeTheme(id, { primary: form.color, mode: form.mode }))))) return;
    } else if (current === 6) {
      if (!(await write(saveWhatsapp))) return;
    } else if (current === 7) {
      if (!site.value) return;
      const id = site.value.id;
      if (!(await write(async () => void (site.value = await sitesService.publish(id))))) return;
    }
    step.value = Math.min(current + 1, LAST_STEP);
    if (step.value === 3) void loadTemplates();
  }
  const back = () => {
    if (canBack.value) step.value -= 1;
  };

  async function addProduct() {
    const price = priceMinor();
    if (!canAddProduct.value || !site.value || price === null) return;
    const id = site.value.id;
    const name = form.productName.trim();
    const shown = form.productPrice.trim();
    await write(async () => {
      const item = await catalogService.create(id, { kind: itemKind(), name: { es: name }, price });
      products.value = [...products.value, { id: item.id, name, price: shown }];
      form.productName = '';
      form.productPrice = '';
    });
  }

  function finish() {
    if (site.value && step.value === LAST_STEP) onDone(site.value, { places: form.pickup || form.delivery });
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      clearTimeout(debounce);
      slugLatest.cancel();
      templatesLatest.cancel();
    });
  }

  return {
    step, form, slugState, site, sites, siteTemplateCount, stores, wantsStore, showAll, products, templatesLoading, busy, error,
    canNext, canBack, canAddProduct, categories: SITE_CATEGORIES,
    editSlug, pickCategory, pickTemplate, toggleAll, loadTemplates, next, back, addProduct, finish,
  };
}
