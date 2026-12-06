import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { env } from '@/config/env';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';
import { contentService, type ContentSection, type SiteContent } from '../services/content.service';
import { cleanContent, missingRequired } from '../utils/section-content';

type Draft = Record<string, unknown>;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const keyOf = (pageKey: string, sectionKey: string) => `${pageKey}/${sectionKey}`;
/** Las URLs de imagen del API pueden venir relativas: se completan con el servidor del API. */
export const absoluteUrl = (url: string) => (url.startsWith('/') ? `${env.apiUrl}${url}` : url);

/**
 * Editar los textos de un sitio. Reglas que cuida:
 *  - un borrador por seccion; cambiar de pagina NO lo pierde, y recargar no pisa lo que se escribio y no se guardo;
 *  - el candado de "guardando" se toma ANTES de esperar al API (un doble clic guarda una vez) y el formulario queda
 *    bloqueado mientras guarda, asi nada que se escriba en ese rato se pierde;
 *  - solo se manda lo limpio (sin textos en blanco ni filas vacias) y, si falta un campo obligatorio, ni se llama al API;
 *  - la respuesta de una carga vieja no pisa a la nueva.
 */
export function useSiteContent(siteId: string) {
  const data = ref<SiteContent | null>(null);
  /** El sitio (color de marca y plantilla) para la vista previa; si no carga, la vista previa usa colores neutros. */
  const site = ref<Site | null>(null);
  const drafts = reactive<Record<string, Draft>>({});
  const baseline = reactive<Record<string, string>>({});
  const images = reactive<Record<string, string>>({});
  const loading = ref(true);
  const error = ref('');
  const saving = ref<string | null>(null);
  const savedKey = ref('');
  const sectionErrors = reactive<Record<string, string>>({});
  const pageBusy = ref<string | null>(null);
  let sequence = 0;
  let alive = true;

  const sectionsOf = (content: SiteContent) => content.pages.flatMap((page) => page.sections.map((section) => ({ page: page.key, section })));
  const findSection = (pageKey: string, sectionKey: string): ContentSection | undefined =>
    data.value?.pages.find((page) => page.key === pageKey)?.sections.find((section) => section.key === sectionKey);
  const snapshot = (section: ContentSection, draft: Draft) => JSON.stringify(cleanContent(section.fields, draft, data.value?.locales));

  /** Hay cambios sin guardar en esa seccion. */
  function dirty(pageKey: string, sectionKey: string): boolean {
    const section = findSection(pageKey, sectionKey);
    const key = keyOf(pageKey, sectionKey);
    return !!section && drafts[key] !== undefined && snapshot(section, drafts[key]) !== baseline[key];
  }
  const anyDirty = computed(() => (data.value ? sectionsOf(data.value).some((item) => dirty(item.page, item.section.key)) : false));

  function adopt(content: SiteContent) {
    data.value = content;
    for (const { page, section } of sectionsOf(content)) {
      const key = keyOf(page, section.key);
      if (drafts[key] !== undefined && dirty(page, section.key)) continue;
      drafts[key] = clone(section.content);
      baseline[key] = snapshot(section, section.content);
    }
  }

  async function load() {
    const mine = ++sequence;
    loading.value = true;
    error.value = '';
    try {
      const [content, list, info] = await Promise.all([contentService.read(siteId), contentService.images(siteId).catch(() => []), sitesService.get(siteId).catch(() => null)]);
      if (!alive || mine !== sequence) return;
      for (const image of list) images[image.id] = absoluteUrl(image.urls.thumb);
      site.value = info;
      adopt(content);
    } catch (e) {
      if (alive && mine === sequence) error.value = errorMessage(e);
    } finally {
      if (alive && mine === sequence) loading.value = false;
    }
  }

  async function save(pageKey: string, sectionKey: string) {
    const section = findSection(pageKey, sectionKey);
    const key = keyOf(pageKey, sectionKey);
    if (saving.value !== null || !section || drafts[key] === undefined) return;
    saving.value = key;
    savedKey.value = '';
    delete sectionErrors[key];
    try {
      const clean = cleanContent(section.fields, drafts[key], data.value?.locales);
      const missing = missingRequired(section.fields, clean);
      if (missing.length > 0) {
        sectionErrors[key] = `missing:${missing.join(',')}`;
        return;
      }
      const saved = await contentService.saveSection(siteId, pageKey, sectionKey, clean);
      if (!alive) return;
      section.content = saved.content;
      drafts[key] = clone(saved.content);
      baseline[key] = snapshot(section, saved.content);
      savedKey.value = key;
    } catch (e) {
      if (alive) sectionErrors[key] = errorMessage(e);
    } finally {
      saving.value = null;
    }
  }

  async function setPageEnabled(pageKey: string, enabled: boolean) {
    if (pageBusy.value !== null) return;
    pageBusy.value = pageKey;
    error.value = '';
    try {
      const content = await contentService.setPageEnabled(siteId, pageKey, enabled);
      if (alive) adopt(content);
    } catch (e) {
      if (alive) error.value = errorMessage(e);
    } finally {
      pageBusy.value = null;
    }
  }

  /** Sube una imagen y devuelve su id (la que se guarda en el campo). */
  async function upload(file: File): Promise<string> {
    const image = await contentService.upload(siteId, file);
    images[image.id] = absoluteUrl(image.urls.thumb);
    return image.id;
  }

  if (getCurrentInstance()) {
    onMounted(load);
    onBeforeUnmount(() => {
      alive = false;
    });
  }
  return { data, site, drafts, images, loading, error, saving, savedKey, sectionErrors, pageBusy, anyDirty, dirty, load, save, setPageEnabled, upload };
}
