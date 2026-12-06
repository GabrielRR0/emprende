<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import type { MapController } from '../core/createMap';
import { createPicker } from '../core/picker';
import type { Picker, PickerSource } from '../core/picker';
import { debounce } from '../core/viewport';
import type { MapKitConfig, PlaceResult } from '../core/types';
import MapKitView from './MapKitView.vue';

export interface PickerLabels {
  search: string;
  searchPlaceholder: string;
  noResults: string;
  pasteLabel: string;
  pastePlaceholder: string;
  pasteApply: string;
  pasteInvalid: string;
  pasteShortLink: string;
  useMyLocation: string;
  clear: string;
  /** Si se pasa, se pide confirmar antes de quitar la ubicación. */
  clearConfirm?: string;
  hint: string;
  resolving: string;
}

const props = defineProps<{
  config: MapKitConfig;
  /** Ubicación actual (null/0,0 = sin ubicación). */
  modelValue: { lat: number | null; lng: number | null } | null;
  labels: PickerLabels;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [v: { lat: number | null; lng: number | null }];
  /** Resultado completo (dirección incluida) y de qué forma se registró. */
  change: [place: PlaceResult | null, source: PickerSource];
  'update:busy': [busy: boolean];
  notice: [message: string];
}>();

const query = ref('');
const pasted = ref('');
const results = ref<PlaceResult[]>([]);
const searched = ref(false);
const pasteError = ref('');
const busy = ref(false);
const picker = shallowRef<Picker | null>(null);

const hasPoint = computed(() => {
  const v = props.modelValue;
  return !!v && v.lat != null && v.lng != null && !(Number(v.lat) === 0 && Number(v.lng) === 0);
});

function onController(c: MapController<any>) {
  const v = props.modelValue;
  const initial = hasPoint.value ? { lat: Number(v!.lat), lng: Number(v!.lng) } : null;
  picker.value = createPicker({
    controller: c,
    geocoder: props.config.geocoder,
    maxBounds: props.config.maxBounds,
    labels: props.config.labels,
    initial,
    onChange: (place, source) => {
      emit('update:modelValue', { lat: place?.lat ?? null, lng: place?.lng ?? null });
      emit('change', place, source);
    },
    onBusy: (b) => {
      busy.value = b;
      emit('update:busy', b);
    },
    onNotice: (m) => emit('notice', m),
  });
  if (initial) void c.ready.then(() => c.flyTo({ ...initial, zoom: 16 }));
}

const runSearch = debounce(async (q: string) => {
  const p = picker.value;
  if (!p || q.trim().length < 3) {
    results.value = [];
    searched.value = false;
    return;
  }
  results.value = await p.search(q);
  searched.value = true;
}, 450);

function onQuery(e: Event) {
  query.value = (e.target as HTMLInputElement).value;
  runSearch(query.value);
}

function choose(r: PlaceResult) {
  picker.value?.choose(r);
  query.value = r.label ?? '';
  results.value = [];
  searched.value = false;
}

async function applyPasted() {
  pasteError.value = '';
  const res = await picker.value?.applyText(pasted.value);
  if (res === 'invalid') pasteError.value = props.labels.pasteInvalid;
  else if (res === 'short-link') pasteError.value = props.labels.pasteShortLink;
  else if (res === 'ok') pasted.value = '';
}

function clear() {
  // Quitar la ubicación borra las coordenadas guardadas al guardar la propiedad: pedir confirmación.
  if (props.labels.clearConfirm && !window.confirm(props.labels.clearConfirm)) return;
  picker.value?.clear();
  query.value = '';
  results.value = [];
}

onBeforeUnmount(() => {
  runSearch.cancel();
  picker.value?.destroy();
});

/** Para que el formulario ubique el punto desde sus campos de ciudad/calle escritos a mano. */
defineExpose({ locateFromAddress: (q: string) => picker.value?.locateFromAddress(q) ?? Promise.resolve(false) });
</script>

<template>
  <div class="mkp" :aria-busy="busy">
    <div class="mkp-tools">
      <div class="mkp-search">
        <label class="mkp-label" :for="'mkp-q'">{{ labels.search }}</label>
        <input
          id="mkp-q"
          class="mkp-input"
          type="search"
          autocomplete="off"
          :value="query"
          :placeholder="labels.searchPlaceholder"
          :disabled="disabled"
          @input="onQuery"
        />
        <ul v-if="results.length" class="mkp-list" role="listbox">
          <li v-for="(r, i) in results" :key="i">
            <button type="button" class="mkp-option" role="option" @click="choose(r)">{{ r.label }}</button>
          </li>
        </ul>
        <p v-else-if="searched" class="mkp-muted">{{ labels.noResults }}</p>
      </div>

      <form class="mkp-paste" @submit.prevent="applyPasted">
        <label class="mkp-label" :for="'mkp-p'">{{ labels.pasteLabel }}</label>
        <div class="mkp-row">
          <input id="mkp-p" v-model="pasted" class="mkp-input" type="text" :placeholder="labels.pastePlaceholder" :disabled="disabled" />
          <button type="submit" class="mkp-btn" :disabled="disabled || !pasted.trim()">{{ labels.pasteApply }}</button>
        </div>
        <p v-if="pasteError" class="mkp-error" role="alert">{{ pasteError }}</p>
      </form>

      <div class="mkp-row">
        <button type="button" class="mkp-btn" :disabled="disabled" @click="picker?.useMyLocation()">{{ labels.useMyLocation }}</button>
        <button type="button" class="mkp-btn mkp-btn--ghost" :disabled="disabled || !hasPoint" @click="clear">{{ labels.clear }}</button>
      </div>
    </div>

    <p class="mkp-muted" aria-live="polite">{{ busy ? labels.resolving : labels.hint }}</p>
    <div class="mkp-map" :class="{ 'is-disabled': disabled }">
      <MapKitView
        eager
        :config="config"
        :cluster="false"
        cooperative-gestures
        @controller="onController"
        @map-click="(la: number, ln: number) => !disabled && picker?.setPoint(la, ln, 'map')"
      />
    </div>
  </div>
</template>

<style scoped>
.mkp { display: grid; gap: 12px; }
.mkp-tools { display: grid; gap: 12px; }
.mkp-search { position: relative; }
.mkp-label { display: block; margin-bottom: 4px; font-size: 13px; font-weight: 600; color: var(--mk-text, inherit); }
.mkp-input {
  width: 100%; min-height: 42px; padding: 0 12px; border-radius: 10px;
  border: 1px solid var(--mk-line, #e6e9f0); background: var(--mk-surface, #fff); color: var(--mk-text, inherit); font: inherit;
}
.mkp-input:focus-visible, .mkp-btn:focus-visible, .mkp-option:focus-visible { outline: 3px solid color-mix(in srgb, var(--mk-accent, #1f6feb) 45%, #fff); outline-offset: 1px; }
.mkp-row { display: flex; gap: 8px; flex-wrap: wrap; }
.mkp-row .mkp-input { flex: 1 1 200px; width: auto; }
.mkp-btn {
  min-height: 42px; padding: 0 14px; border-radius: 10px; border: 1px solid transparent; cursor: pointer; font: inherit; font-weight: 600;
  background: var(--mk-accent, #1f6feb); color: #fff;
}
.mkp-btn--ghost { background: transparent; color: var(--mk-text, inherit); border-color: var(--mk-line, #e6e9f0); }
.mkp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.mkp-list {
  position: absolute; z-index: 20; left: 0; right: 0; margin: 4px 0 0; padding: 4px; list-style: none; max-height: 260px; overflow: auto;
  background: var(--mk-surface, #fff); border: 1px solid var(--mk-line, #e6e9f0); border-radius: 12px; box-shadow: var(--mk-shadow, 0 6px 18px rgba(0,0,0,.2));
}
.mkp-option { display: block; width: 100%; padding: 10px; text-align: left; border: 0; background: transparent; border-radius: 8px; cursor: pointer; font: inherit; color: var(--mk-text, inherit); }
.mkp-option:hover { background: color-mix(in srgb, var(--mk-accent, #1f6feb) 10%, transparent); }
.mkp-muted { margin: 0; font-size: 13px; color: var(--mk-muted, #566073); }
.mkp-error { margin: 4px 0 0; font-size: 13px; color: #c0392b; }
.mkp-map { height: clamp(280px, 48vh, 460px); border-radius: 14px; overflow: hidden; border: 1px solid var(--mk-line, #e6e9f0); }
.mkp-map :deep(.mk-wrap) { height: 100%; }
.mkp-map.is-disabled { opacity: 0.6; pointer-events: none; }
</style>
