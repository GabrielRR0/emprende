<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { draftBase } from '../services/draft-preview.service';
import type { PreviewState } from '../composables/useLivePreview';
import { parsePick } from '../utils/preview-pick';

/**
 * La pagina REAL del sitio (la plantilla escogida, con lo que se escribe) en un iframe dibujado a un ancho de pantalla
 * "virtual" (escritorio o celular) y reducido para que quepa. Es la misma pagina que veran las visitas. Un clic en un texto o
 * foto avisa cual es su campo (`pick`); el campo que se edita se resalta ahi y la pagina baja hasta la seccion que se abre.
 */
const props = defineProps<{ src: string; state: PreviewState; mobile: boolean; title: string; height: number; section: string; field: string }>();
const emit = defineEmits<{ retry: []; pick: [section: string, field: string] }>();
const { t } = useI18n();
const frame = ref<HTMLIFrameElement | null>(null);
const box = ref<HTMLElement | null>(null);
const available = ref(0);
let observer: ResizeObserver | null = null;
const width = computed(() => (props.mobile ? 390 : 1100));
const scale = computed(() => (available.value > 0 ? Math.min(1, available.value / width.value) : 0.4));

const send = (message: Record<string, string>) => frame.value?.contentWindow?.postMessage(message, draftBase());
const highlight = () => props.section && send({ type: 'highlight', section: props.section, field: props.field });
/** Pide a la pagina que baje hasta una seccion. */
const scrollTo = (section: string) => section && send({ type: 'scroll-to', section });
defineExpose({ scrollTo });

// Solo se atiende a ESTE iframe y a su origen: cualquier otro mensaje se ignora.
function onMessage(event: MessageEvent) {
  if (event.source !== frame.value?.contentWindow || event.origin !== draftBase()) return;
  const picked = parsePick(event.data);
  if (picked) emit('pick', picked.section, picked.field);
}
// La pagina se recarga con cada cambio: al terminar de cargar se vuelve a marcar el campo que se edita.
watch(() => [props.section, props.field], highlight);

onMounted(() => {
  window.addEventListener('message', onMessage);
  if (!box.value) return;
  available.value = box.value.clientWidth;
  observer = new ResizeObserver(() => {
    available.value = box.value?.clientWidth ?? 0;
  });
  observer.observe(box.value);
});
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage);
  observer?.disconnect();
});
</script>

<template>
  <div ref="box" class="relative w-full overflow-hidden" :style="{ height: `${height}px`, borderRadius: '14px', border: '1px solid var(--line)', background: '#fff' }">
    <iframe
      v-if="src"
      ref="frame"
      :src="src"
      :title="title"
      sandbox="allow-same-origin allow-scripts"
      referrerpolicy="no-referrer"
      class="absolute left-0 top-0 border-0 origin-top-left"
      :style="{ width: `${width}px`, height: `${height / scale}px`, transform: `scale(${scale})` }"
      @load="highlight"
    ></iframe>
    <p v-if="!src && state !== 'error'" class="absolute inset-0 grid place-items-center hint" role="status">{{ t('content.previewUpdating') }}</p>
    <span v-else-if="state === 'loading'" class="chip chip-accent absolute right-3 top-3" role="status">{{ t('content.previewUpdating') }}</span>
    <div v-if="state === 'error'" class="absolute inset-x-3 bottom-3 alert" role="alert">
      {{ t('content.previewFail') }}
      <button class="btn btn-quiet !min-h-9 ml-2" type="button" @click="emit('retry')">{{ t('common.retry') }}</button>
    </div>
  </div>
</template>
