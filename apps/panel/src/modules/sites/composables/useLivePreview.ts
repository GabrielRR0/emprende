import { computed, getCurrentInstance, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { sitePagePath, type Locale, type SiteData } from '@app/shared';
import { draftBase, publishDraft } from '../services/draft-preview.service';

export const PREVIEW_DELAY_MS = 700;
export type PreviewState = 'idle' | 'loading' | 'ready' | 'error';

/**
 * La plantilla REAL con lo que se esta escribiendo. Cada cambio de `siteData` se manda (tras una pausa corta) al servidor de
 * sitios y el iframe se recarga. Reglas: solo se manda si el contenido cambio de verdad; la respuesta de un envio viejo nunca
 * pisa a uno nuevo; si el envio falla, el iframe sigue mostrando lo ultimo que se vio y se avisa (con "Reintentar").
 */
export function useLivePreview(siteData: Ref<SiteData | null>, pageKey: Ref<string>, locale: Ref<Locale>, options: { enabled?: boolean; delay?: number; publish?: typeof publishDraft } = {}) {
  const publish = options.publish ?? publishDraft;
  const delay = options.delay ?? PREVIEW_DELAY_MS;
  const id = ref<string | null>(null);
  const state = ref<PreviewState>('idle');
  const revision = ref(0);
  let sent = '';
  let sequence = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;
  let alive = true;

  async function push(force = false) {
    const data = siteData.value;
    if (!data || options.enabled === false) return;
    const body = JSON.stringify(data);
    if (!force && body === sent && id.value) return;
    const mine = ++sequence;
    controller?.abort();
    controller = new AbortController();
    state.value = 'loading';
    try {
      const next = await publish(data, id.value, controller.signal);
      if (!alive || mine !== sequence) return;
      id.value = next;
      sent = body;
      revision.value += 1;
      state.value = 'ready';
    } catch {
      if (alive && mine === sequence) state.value = 'error';
    }
  }

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void push(), delay);
  };
  watch(siteData, schedule, { deep: true, immediate: true });

  /** Direccion del iframe: la pagina y el idioma que se editan; `v` fuerza la recarga cuando llega un cambio nuevo. */
  const src = computed(() => (id.value ? `${draftBase()}/preview-draft/${id.value}${sitePagePath(locale.value, pageKey.value) === '/' ? '' : sitePagePath(locale.value, pageKey.value)}?v=${revision.value}` : ''));

  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      alive = false;
      clearTimeout(timer);
      controller?.abort();
    });
  }
  return { id, state, src, retry: () => push(true) };
}
