<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { env } from '@/config/env';

/**
 * La plantilla REAL: la pagina de ejemplo de apps/sites (/preview/<id>) dentro de un iframe dibujado a un ancho de pantalla
 * "virtual" (escritorio o celular) y reducido para que quepa. Es solo lectura: sin scripts (la plantilla no los usa), y en las
 * miniaturas ni se puede hacer clic. Si las vistas reales estan apagadas muestra `fallback` (un dibujo).
 */
const props = withDefaults(defineProps<{ templateId: string; title: string; width?: number; height: number; interactive?: boolean; brand?: string }>(), { width: 1280, interactive: false, brand: '' });

const box = ref<HTMLElement | null>(null);
const available = ref(0);
let observer: ResizeObserver | null = null;
const scale = computed(() => (available.value > 0 ? Math.min(1, available.value / props.width) : 0.25));
// El color de marca (#rrggbb) viaja como ?brand=: la plantilla se ve con el color del sitio (o el que se esta probando).
const src = computed(() => `${env.sitesBaseUrl.replace(/\/$/, '')}/preview/${encodeURIComponent(props.templateId)}${/^#[0-9a-f]{6}$/i.test(props.brand) ? `?brand=${encodeURIComponent(props.brand)}` : ''}`);

onMounted(() => {
  if (!box.value) return;
  available.value = box.value.clientWidth;
  observer = new ResizeObserver(() => {
    available.value = box.value?.clientWidth ?? 0;
  });
  observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="box" class="relative w-full overflow-hidden" :style="{ height: `${height}px`, borderRadius: '14px', border: '1px solid var(--line)', background: '#fff' }">
    <iframe
      v-if="env.templatePreview"
      :src="src"
      :title="title"
      sandbox="allow-same-origin"
      loading="lazy"
      referrerpolicy="no-referrer"
      :tabindex="interactive ? 0 : -1"
      :inert="!interactive"
      class="absolute left-0 top-0 border-0 origin-top-left"
      :style="{ width: `${width}px`, height: `${height / scale}px`, transform: `scale(${scale})`, pointerEvents: interactive ? 'auto' : 'none' }"
    ></iframe>
    <slot v-else />
  </div>
</template>
