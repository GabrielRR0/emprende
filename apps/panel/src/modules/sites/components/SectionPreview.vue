<script setup lang="ts">
import type { FieldSpec, Locale } from '@app/shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TemplateLook } from '../utils/template-look';
import type { ContentSection } from '../services/content.service';
import { fieldOf } from '../utils/preview-pick';

/**
 * Vista previa de UN bloque con el aspecto de la plantilla y el color de marca del sitio. Se arma con los campos del
 * bloque (etiqueta, titulo, texto, boton, foto, listas) y se actualiza mientras se escribe; el campo que se edita se resalta.
 */
const props = defineProps<{
  section: ContentSection;
  draft: Record<string, unknown>;
  lang: Locale;
  focus: string;
  look: TemplateLook;
  mobile: boolean;
  images: Record<string, string>;
}>();
const emit = defineEmits<{ pick: [field: string] }>();
const { t } = useI18n();

const TAGS = ['eyebrow', 'badge', 'chip', 'tag'];
const TEXTS = ['subtitle', 'intro', 'quote', 'body', 'text', 'description'];
const BUTTONS = ['ctaLabel', 'cta2Label', 'buttonLabel'];
const text = (source: Record<string, unknown>, key: string): string => {
  const value = source[key] as Record<string, string> | undefined;
  return value?.[props.lang] || value?.es || '';
};
const keys = (list: string[]) => list.filter((key) => key in props.section.fields);
const has = (key: string) => key in props.section.fields;
const lists = computed(() => Object.entries(props.section.fields).filter((entry): entry is [string, Extract<FieldSpec, { type: 'list' }>] => entry[1].type === 'list'));
const rows = (key: string) => (Array.isArray(props.draft[key]) ? (props.draft[key] as Record<string, unknown>[]) : []);
const heading = (source: Record<string, unknown>) => text(source, 'title') || text(source, 'name');
const imageUrl = computed(() => {
  const id = props.draft.image;
  return typeof id === 'string' ? props.images[id] : undefined;
});
const mark = (key: string) => ({ outline: `2px solid ${props.focus === key ? props.look.brand : 'transparent'}`, outlineOffset: '3px', borderRadius: '6px' });
const vars = computed(() => ({
  background: props.look.bg, color: props.look.ink, fontFamily: props.look.font, borderRadius: '14px',
}));
</script>

<template>
  <div class="grid gap-4 p-5" :style="vars" @click="emit('pick', fieldOf($event.target))">
    <span v-for="key in keys(TAGS)" :key="key" :data-field="key" class="justify-self-start px-3 py-1 text-xs font-semibold" :style="{ ...mark(key), background: look.chipBg, color: look.chipInk, borderRadius: look.pill, textTransform: look.caps }">
      {{ text(draft, key) || t('content.sampleTag') }}
    </span>
    <h3 v-if="has('title') || has('name')" :data-field="has('title') ? 'title' : 'name'" class="font-bold leading-tight" :style="{ ...mark(has('title') ? 'title' : 'name'), fontSize: mobile ? '1.4rem' : '1.9rem', fontFamily: look.font }">
      {{ heading(draft) || t('content.sampleTitle') }}
    </h3>
    <p v-for="key in keys(TEXTS)" :key="key" :data-field="key" class="text-[0.95rem] leading-relaxed whitespace-pre-line" :style="{ ...mark(key), color: look.mut }">
      {{ text(draft, key) || t('content.sampleText') }}
    </p>
    <div v-if="has('image')" data-field="image" class="w-full overflow-hidden" :style="{ ...mark('image'), aspectRatio: '16/9', borderRadius: look.radius, background: imageUrl ? `center/cover url(${imageUrl})` : look.image }" role="img" :aria-label="t('content.photo')"></div>
    <div class="flex gap-3 flex-wrap">
      <span v-for="key in keys(BUTTONS)" :key="key" :data-field="key" class="inline-flex items-center px-5 font-semibold min-h-11" :style="{ ...mark(key), background: key === 'cta2Label' ? 'transparent' : look.brand, color: key === 'cta2Label' ? look.ink : look.brandInk, border: `1.5px solid ${look.brand}`, borderRadius: look.pill, textTransform: look.caps }">
        {{ text(draft, key) || t('content.sampleButton') }}
      </span>
    </div>
    <div v-for="[key] in lists" :key="key" :data-field="key" class="grid gap-3" :style="{ gridTemplateColumns: mobile ? '1fr' : 'repeat(auto-fill, minmax(150px, 1fr))' }">
      <div v-for="(row, index) in rows(key).length ? rows(key) : [{}, {}]" :key="index" class="grid gap-1 p-3" :style="{ background: look.card, borderRadius: look.radius }">
        <strong>{{ heading(row) || t('content.sampleItem') }}</strong>
        <span class="text-sm" :style="{ color: look.mut }">{{ text(row, 'text') || text(row, 'description') || text(row, 'label') || text(row, 'meta') || t('content.sampleText') }}</span>
        <span v-if="text(row, 'price')" class="font-semibold" :style="{ color: look.ink }">{{ text(row, 'price') }}</span>
      </div>
    </div>
  </div>
</template>
