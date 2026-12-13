import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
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
 *  - la respuesta de una carga vieja no pisa a la nueva;
 *  - con `autosave`, cada seccion se guarda sola tras una pausa al escribir. El formulario NO se bloquea mientras guarda (si no, se
 *    perderia el foco al teclear): se guarda lo que habia al enviar y, si se escribio algo mas, queda pendiente y se guarda de nuevo;
 *  - una seccion con un obligatorio vacio no se guarda y muestra el aviso al instante; una que fallo no se reintenta sola en
 *    bucle (solo cuando cambia de nuevo o con "Guardar ahora").
 */
/** Espera sin escribir antes de guardar sola una seccion. */
export const AUTOSAVE_MS = 1500;
export type SaveState = 'saving' | 'error' | 'invalid' | 'pending' | 'saved';

export function useSiteContent(siteId: string, options: { autosave?: boolean; delay?: number } = {}) {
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
  const delay = options.delay ?? AUTOSAVE_MS;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const running = new Map<string, Promise<void>>();
  const queued = new Set<string>();
  /** Lo que se intento mandar y el API rechazo: no se reintenta solo hasta que cambie. */
  const failed = new Map<string, string>();
  const isMissing = (key: string) => sectionErrors[key]?.startsWith('missing:') === true;
  const clearTimer = (key: string) => {
    clearTimeout(timers.get(key));
    timers.delete(key);
  };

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

  /** Guarda una seccion. Una sola peticion por seccion a la vez: si se pide otra mientras tanto, se repite al terminar solo si quedo algo nuevo. */
  function save(pageKey: string, sectionKey: string): Promise<void> {
    const key = keyOf(pageKey, sectionKey);
    clearTimer(key);
    if (running.has(key)) {
      queued.add(key);
      return running.get(key)!;
    }
    const job = doSave(pageKey, sectionKey, key).finally(() => {
      running.delete(key);
      if (queued.delete(key) && alive && !failed.has(key) && dirty(pageKey, sectionKey)) void save(pageKey, sectionKey);
    });
    running.set(key, job);
    return job;
  }

  async function doSave(pageKey: string, sectionKey: string, key: string) {
    const section = findSection(pageKey, sectionKey);
    if (!section || drafts[key] === undefined) return;
    const clean = cleanContent(section.fields, drafts[key], data.value?.locales);
    const missing = missingRequired(section.fields, clean);
    if (missing.length > 0) {
      sectionErrors[key] = `missing:${missing.join(',')}`;
      return;
    }
    const sent = JSON.stringify(clean);
    if (sent === baseline[key]) {
      delete sectionErrors[key];
      return;
    }
    saving.value = key;
    savedKey.value = '';
    delete sectionErrors[key];
    failed.delete(key);
    try {
      const saved = await contentService.saveSection(siteId, pageKey, sectionKey, clean);
      if (!alive) return;
      section.content = saved.content;
      baseline[key] = snapshot(section, saved.content);
      // Si mientras guardaba se escribio algo mas, el borrador se respeta (sigue pendiente); si no, se alinea con lo que quedo guardado.
      if (snapshot(section, drafts[key]!) === sent) drafts[key] = clone(saved.content);
      savedKey.value = key;
    } catch (e) {
      if (alive) {
        sectionErrors[key] = errorMessage(e);
        failed.set(key, sent);
      }
    } finally {
      if (saving.value === key) saving.value = null;
    }
  }

  /** Revisa las secciones tocadas: avisa al instante lo obligatorio que falta y, con autosave, programa el guardado. */
  function review() {
    if (!data.value) return;
    for (const { page, section } of sectionsOf(data.value)) {
      const key = keyOf(page, section.key);
      if (drafts[key] === undefined) continue;
      if (!dirty(page, section.key)) {
        if (isMissing(key)) delete sectionErrors[key];
        clearTimer(key);
        continue;
      }
      const clean = cleanContent(section.fields, drafts[key], data.value.locales);
      const missing = missingRequired(section.fields, clean);
      if (missing.length > 0) {
        sectionErrors[key] = `missing:${missing.join(',')}`;
        clearTimer(key);
        continue;
      }
      if (isMissing(key)) delete sectionErrors[key];
      if (!options.autosave || failed.get(key) === JSON.stringify(clean)) continue;
      clearTimer(key);
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          void save(page, section.key);
        }, delay),
      );
    }
  }
  watch(drafts, review, { deep: true });

  /** Guarda ya todo lo pendiente (al salir de la pantalla). Lo invalido o rechazado queda como estaba y se avisa. */
  async function flush() {
    if (!data.value) return;
    await Promise.all([...running.values()]);
    for (const { page, section } of sectionsOf(data.value)) if (dirty(page, section.key)) await save(page, section.key);
  }

  /** Vuelve la seccion a lo ultimo que se guardo. */
  function discard(pageKey: string, sectionKey: string) {
    const section = findSection(pageKey, sectionKey);
    const key = keyOf(pageKey, sectionKey);
    if (!section) return;
    clearTimer(key);
    failed.delete(key);
    delete sectionErrors[key];
    drafts[key] = clone(section.content);
  }

  const saveState = computed<SaveState>(() => {
    const errors = Object.values(sectionErrors);
    if (saving.value !== null) return 'saving';
    if (errors.some((message) => !message.startsWith('missing:'))) return 'error';
    if (errors.length > 0) return 'invalid';
    return anyDirty.value ? 'pending' : 'saved';
  });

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
      timers.forEach((timer) => clearTimeout(timer));
    });
  }
  return { data, site, drafts, images, loading, error, saving, savedKey, sectionErrors, pageBusy, anyDirty, saveState, dirty, load, save, flush, discard, setPageEnabled, upload };
}
