<script setup lang="ts" generic="T = unknown">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { createMap } from '../core/createMap';
import type { MapController, MapOptions } from '../core/createMap';
import type { MapColors } from '../core/style';
import type { MapItem, MapKitConfig, ViewportInfo } from '../core/types';
import '../styles/map-kit.css';

/**
 * Mapa listo para usar. No descarga MapLibre hasta que el bloque entra en pantalla
 * (o de inmediato con `eager`). Reserva su alto, así no mueve el layout al cargar.
 */
const props = withDefaults(
  defineProps<{
    config: MapKitConfig;
    items?: MapItem<T>[];
    selectedId?: string | null;
    popupId?: string | null;
    dark?: boolean;
    /** Tipo de mapa inicial (id de `config.mapTypes`). */
    mapType?: string;
    /** Si hay 2 o más, se muestra un selector para el visitante (recuerda su elección en su navegador). */
    mapTypeOptions?: { id: string; label: string }[];
    mapTypeLabel?: string;
    /** Colores que mandan sobre las variables CSS (vista previa en el admin). */
    colors?: Partial<MapColors>;
    cluster?: boolean;
    cooperativeGestures?: boolean;
    /** Iniciar sin esperar a que sea visible (selector del admin, mapa a pantalla completa). */
    eager?: boolean;
    /** Distancia previa a entrar en pantalla desde la que se empieza a cargar. */
    rootMargin?: string;
    renderPin?: MapOptions<T>['renderPin'];
    renderPopup?: MapOptions<T>['renderPopup'];
    ariaLabel?: string;
  }>(),
  { items: () => [], selectedId: null, popupId: null, dark: false, mapType: '', cluster: true, eager: false, rootMargin: '300px' },
);

const emit = defineEmits<{
  select: [id: string | null];
  viewport: [info: ViewportInfo];
  mapClick: [lat: number, lng: number];
  status: [status: 'ready' | 'offline' | 'unsupported'];
  notice: [message: string];
  'update:mapType': [id: string];
  /** El controlador existe (el mapa puede tardar en estar listo: usa `controller.ready`). */
  controller: [controller: MapController<T>];
}>();

const STORE_KEY = 'mk-map-type';
/** La elección del visitante (si la hubo y sigue siendo válida) manda sobre la del admin. */
function initialType(): string {
  const options = props.mapTypeOptions ?? [];
  if (options.length > 1) {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved && options.some((o) => o.id === saved)) return saved;
    } catch {
      /* sin almacenamiento: se usa el del admin */
    }
  }
  return props.mapType;
}
const currentType = ref(props.mapType);

function pickType(id: string) {
  currentType.value = id;
  emit('update:mapType', id);
  try {
    localStorage.setItem(STORE_KEY, id);
  } catch {
    /* ignorar */
  }
}

const root = ref<HTMLElement | null>(null);
const mapEl = ref<HTMLElement | null>(null);
const loading = ref(true);
const controller = shallowRef<MapController<T> | null>(null);
let observer: IntersectionObserver | null = null;

function start() {
  if (controller.value || !mapEl.value) return;
  observer?.disconnect();
  observer = null;
  const c = createMap<T>({
    config: props.config,
    container: mapEl.value,
    items: props.items,
    selectedId: props.selectedId,
    dark: props.dark,
    mapType: currentType.value,
    colors: props.colors,
    cluster: props.cluster,
    cooperativeGestures: props.cooperativeGestures,
    renderPin: props.renderPin,
    renderPopup: props.renderPopup,
    onSelect: (id) => emit('select', id),
    onViewport: (info) => emit('viewport', info),
    onMapClick: (lat, lng) => emit('mapClick', lat, lng),
    onStatus: (s) => emit('status', s),
    onNotice: (m) => emit('notice', m),
  });
  controller.value = c;
  emit('controller', c);
  c.setPopup(props.popupId);
  void c.ready.then(() => {
    loading.value = false;
  });
}

onMounted(() => {
  currentType.value = initialType();
  if (props.eager || typeof IntersectionObserver === 'undefined') return start();
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) start();
    },
    { rootMargin: props.rootMargin },
  );
  if (root.value) observer.observe(root.value);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  controller.value?.destroy();
  controller.value = null;
});

watch(() => props.items, (v) => controller.value?.setItems(v), { deep: false });
watch(() => props.selectedId, (v) => controller.value?.setSelected(v ?? null));
watch(() => props.popupId, (v) => controller.value?.setPopup(v ?? null));
watch(() => props.mapType, (v) => (currentType.value = v));
watch(
  [() => props.dark, currentType, () => props.colors],
  ([dark, mapType, colors]) => controller.value?.setMode({ dark, mapType, colors }),
  { deep: true },
);

defineExpose({ controller });
</script>

<template>
  <div ref="root" class="mk-wrap" role="region" :aria-label="ariaLabel">
    <div ref="mapEl" class="mk-map" />
    <div v-if="loading" class="mk-placeholder" :class="{ 'is-loading': !!controller }" aria-hidden="true" />
    <div v-if="mapTypeOptions && mapTypeOptions.length > 1" class="mk-types" role="group" :aria-label="mapTypeLabel">
      <button
        v-for="o in mapTypeOptions"
        :key="o.id"
        type="button"
        class="mk-type"
        :class="{ 'is-on': currentType === o.id }"
        :aria-pressed="currentType === o.id"
        @click="pickType(o.id)"
      >
        {{ o.label }}
      </button>
    </div>
    <div v-if="$slots.default" class="mk-controls"><slot :controller="controller" /></div>
    <slot name="overlay" :controller="controller" />
  </div>
</template>
