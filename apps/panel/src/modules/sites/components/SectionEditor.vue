<script setup lang="ts">
import type { Locale, ScalarField } from '@app/shared';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ContentSection } from '../services/content.service';
import { moveItem } from '../utils/list-order';
import { humanize } from '../utils/section-content';
import ContentField from './ContentField.vue';

/** Un bloque de la pagina como un paso: se abre para editarlo, con un campo por cada cosa que la plantilla deja cambiar. */
const props = defineProps<{
  section: ContentSection;
  draft: Record<string, unknown>;
  step: number;
  open: boolean;
  lang: Locale;
  images: Record<string, string>;
  upload: (file: File) => Promise<string>;
  dirty: boolean;
  saving: boolean;
  justSaved: boolean;
  error: string;
}>();
const emit = defineEmits<{ save: []; discard: []; toggle: []; focus: [key: string]; blur: [] }>();
const { t, te, locale } = useI18n();

const fieldLabel = (key: string) => (te(`content.fields.${key}`) ? t(`content.fields.${key}`) : humanize(key));
const tipOf = (key: string, type: string) => (te(`content.tips.${key}`) ? t(`content.tips.${key}`) : t(`content.tipsByType.${type}`));
const exampleOf = (key: string) => (te(`content.examples.${key}`) ? t(`content.examples.${key}`) : '');
const title = () => (locale.value === 'en' && props.section.label.en ? props.section.label.en : props.section.label.es);
// El API guarda los campos en JSON y pierde su orden: se ordenan como la gente espera verlos (titulo antes que boton, listas al final).
const ORDER = ['eyebrow', 'badge', 'title', 'name', 'subtitle', 'intro', 'quote', 'author', 'role', 'body', 'text', 'description', 'price', 'image', 'caption', 'ctaLabel', 'ctaUrl', 'cta2Label', 'cta2Url', 'buttonLabel', 'buttonUrl', 'url', 'meta', 'tags'];
const rank = (key: string, spec: { type: string }) => (spec.type === 'list' ? 1000 : ORDER.includes(key) ? ORDER.indexOf(key) : 100);
const sorted = <T extends { type: string }>(fields: Record<string, T>) => Object.entries(fields).sort(([a, x], [b, y]) => rank(a, x) - rank(b, y));
const rows = (key: string): Record<string, unknown>[] => (Array.isArray(props.draft[key]) ? (props.draft[key] as Record<string, unknown>[]) : []);
const setRows = (key: string, value: Record<string, unknown>[]) => {
  props.draft[key] = value;
};
const addRow = (key: string, max: number) => rows(key).length < max && setRows(key, [...rows(key), {}]);
const removeRow = (key: string, index: number) => setRows(key, rows(key).filter((_, i) => i !== index));
const moveRow = (key: string, index: number, by: -1 | 1) => setRows(key, moveItem(rows(key), index, index + by));
// Arrastrar y soltar: solo entre filas de la MISMA lista; los botones subir/bajar siguen para teclado y celular.
const drag = ref<{ key: string; from: number } | null>(null);
const over = ref(-1);
const startDrag = (event: DragEvent, key: string, from: number) => {
  drag.value = { key, from };
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
};
const endDrag = () => {
  drag.value = null;
  over.value = -1;
};
const dropOn = (key: string, to: number) => {
  const current = drag.value;
  endDrag();
  if (current && current.key === key) setRows(key, moveItem(rows(key), current.from, to));
};
const esText = (source: Record<string, unknown>, key: string) => ((source[key] as Record<string, string> | undefined)?.es ?? '');
/** Campos sueltos (no de listas) que faltan, para marcarlos en su sitio. */
const missingTop = () => (props.error.startsWith('missing:') ? props.error.slice(8).split(',').filter((path) => !path.includes('.')) : []);
const message = () => {
  if (!props.error.startsWith('missing:')) return props.error;
  const names = props.error.slice(8).split(',').map((path) => path.split('.').map((part) => (/^\d+$/.test(part) ? `#${part}` : fieldLabel(part))).join(' › '));
  return t('content.missing', { fields: names.join(', ') });
};
</script>

<template>
  <form class="card !p-0 overflow-hidden" @submit.prevent="emit('save')">
    <button type="button" class="w-full flex items-center justify-between gap-3 p-4 bg-transparent border-0 cursor-pointer text-left" :aria-expanded="open" @click="emit('toggle')">
      <span class="flex items-center gap-3">
        <span class="step-dot" :class="{ on: open }" aria-hidden="true">{{ step }}</span>
        <span class="grid"><strong class="text-base">{{ title() }}</strong><span class="hint">{{ Object.keys(section.content).length === 0 ? t('content.exampleShort') : t('content.edited') }}</span></span>
      </span>
      <span class="flex items-center gap-2">
        <span v-if="saving" class="chip chip-accent" role="status">{{ t('content.state.saving') }}</span>
        <span v-else-if="dirty" class="chip chip-accent">{{ t('content.unsaved') }}</span>
        <span v-else-if="justSaved" class="chip chip-ok" role="status">{{ t('content.saved') }}</span>
        <span aria-hidden="true" style="color: var(--mut)">{{ open ? '⌃' : '⌄' }}</span>
      </span>
    </button>
    <div v-if="open" class="grid gap-5 p-4 pt-0">
      <slot name="extra" :section="section" />
      <fieldset class="grid gap-5 border-0 p-0 m-0 min-w-0">
        <template v-for="[key, spec] in sorted(section.fields)" :key="key">
          <div v-if="spec.type === 'list'" class="grid gap-3">
            <strong class="text-sm">{{ fieldLabel(key) }} <span class="hint">({{ rows(key).length }} / {{ spec.max }})</span></strong>
            <div
              v-for="(row, index) in rows(key)"
              :key="index"
              class="grid gap-4 p-3 rounded-2xl row-card"
              :class="{ dragging: drag?.key === key && drag.from === index, 'drop-here': drag?.key === key && over === index && drag.from !== index }"
              style="background: var(--fill)"
              @dragover.prevent="drag?.key === key && (over = index)"
              @drop.prevent="dropOn(key, index)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="drag-handle" draggable="true" role="img" :aria-label="t('content.dragHandle')" :title="t('content.dragHandle')" @dragstart="startDrag($event, key, index)" @dragend="endDrag">⋮⋮</span>
                <span class="hint">#{{ index + 1 }}</span>
              </div>
              <ContentField
                v-for="[subKey, sub] in sorted(spec.fields)"
                :id="`${section.key}-${key}-${index}-${subKey}`"
                :key="subKey"
                :spec="sub as ScalarField"
                :label="fieldLabel(subKey)"
                :tip="tipOf(subKey, sub.type)"
                :example="exampleOf(subKey)"
                :model-value="row[subKey]"
                :lang="lang"
                :fallback="esText(row, subKey)"
                :images="images"
                :upload="upload"
                @update:model-value="row[subKey] = $event"
                @focus="emit('focus', subKey)"
                @blur="emit('blur')"
              />
              <div class="flex gap-2 flex-wrap">
                <button class="btn btn-quiet !min-h-9" type="button" :disabled="index === 0" @click="moveRow(key, index, -1)">↑ {{ t('content.up') }}</button>
                <button class="btn btn-quiet !min-h-9" type="button" :disabled="index === rows(key).length - 1" @click="moveRow(key, index, 1)">↓ {{ t('content.down') }}</button>
                <button class="btn btn-danger !min-h-9" type="button" @click="removeRow(key, index)">{{ t('content.remove') }}</button>
              </div>
            </div>
            <button class="btn btn-quiet justify-self-start" type="button" :disabled="rows(key).length >= spec.max" @click="addRow(key, spec.max)">+ {{ t('content.add') }}</button>
          </div>
          <ContentField
            v-else
            :id="`${section.key}-${key}`"
            :invalid="missingTop().includes(key)"
            :spec="spec as ScalarField"
            :label="fieldLabel(key)"
            :tip="tipOf(key, spec.type)"
            :example="exampleOf(key)"
            :model-value="draft[key]"
            :lang="lang"
            :fallback="esText(draft, key)"
            :images="images"
            :upload="upload"
            @update:model-value="draft[key] = $event"
            @focus="emit('focus', key)"
            @blur="emit('blur')"
          />
        </template>
      </fieldset>
      <p v-if="error" class="alert" role="alert">{{ message() }}</p>
      <div v-if="dirty" class="flex gap-2 flex-wrap">
        <button class="btn btn-quiet !min-h-10" type="submit" :disabled="saving">{{ t('content.saveNow') }}</button>
        <button class="btn btn-quiet !min-h-10" type="button" @click="emit('discard')">{{ t('content.undo') }}</button>
      </div>
    </div>
  </form>
</template>
