import { SITE_CATEGORIES, type TemplateCategory } from '@app/shared';
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site, type TemplateSummary } from '../services/sites.service';

/** Pestanas de la pantalla: los tipos de negocio y, al final, las tiendas. */
export const TEMPLATE_TABS: readonly TemplateCategory[] = [...SITE_CATEGORIES, 'tienda'];

/**
 * Ver TODAS las plantillas, separadas por tipo de negocio, y cambiar la de un sitio que ya existe. Reglas que cuida:
 *  - la respuesta de una carga vieja no pisa a la nueva (reintentar, o salir de la pantalla);
 *  - el candado se toma ANTES de esperar al API: un doble clic (o dos plantillas a la vez) manda un solo cambio;
 *  - solo se aplica una plantilla de SU tipo de negocio (el contenido se conserva) o de tienda; las de otro tipo se ven pero
 *    no se aplican (el API tampoco lo permite: cambiar de tipo es crear otro sitio);
 *  - elegir la que ya esta en uso no llama al API, y si el API rechaza el cambio la pantalla no cambia.
 */
export function useChangeTemplate(siteId: string) {
  const site = ref<Site | null>(null);
  const templates = ref<TemplateSummary[]>([]);
  const tab = ref<TemplateCategory | null>(null);
  const loading = ref(true);
  const busyId = ref<string | null>(null);
  const error = ref('');
  const applied = ref('');
  let sequence = 0;
  let alive = true;

  const countOf = (category: TemplateCategory) => templates.value.filter((tpl) => tpl.category === category).length;
  const tabs = computed(() => TEMPLATE_TABS.map((category) => ({ category, count: countOf(category) })).filter((entry) => entry.count > 0));
  const visible = computed(() => templates.value.filter((tpl) => tpl.category === tab.value));

  const isCurrent = (tpl: TemplateSummary) => (tpl.kind === 'store' ? tpl.id === site.value?.storeTemplateId : tpl.id === site.value?.templateId);
  /** Se puede aplicar a ESTE sitio: de su tipo de negocio (o de tienda) y sin plan superior. */
  const canApply = (tpl: TemplateSummary) => !!site.value && !isCurrent(tpl) && tpl.minPlan === null && (tpl.kind === 'store' || tpl.category === site.value.category);

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const current = await sitesService.get(siteId);
      const list = await sitesService.templates();
      if (alive && mine === sequence) {
        site.value = current;
        templates.value = list;
        if (!tab.value || !list.some((tpl) => tpl.category === tab.value)) tab.value = current.category;
      }
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function apply(templateId: string) {
    const tpl = templates.value.find((item) => item.id === templateId);
    if (busyId.value !== null || !site.value || !tpl || !canApply(tpl)) return;
    busyId.value = templateId;
    error.value = '';
    applied.value = '';
    try {
      const updated = tpl.kind === 'store' ? await sitesService.changeStoreTemplate(site.value.id, templateId) : await sitesService.changeTemplate(site.value.id, templateId);
      if (alive) {
        site.value = updated;
        applied.value = templateId;
      }
    } catch (e) {
      if (alive) error.value = errorMessage(e);
    } finally {
      busyId.value = null;
    }
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { site, templates, tab, tabs, visible, loading, busyId, error, applied, isCurrent, canApply, load, apply };
}
