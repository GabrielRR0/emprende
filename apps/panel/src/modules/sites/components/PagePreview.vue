<script setup lang="ts">
import type { Locale } from '@app/shared';
import { useI18n } from 'vue-i18n';
import type { ContentSection } from '../services/content.service';
import type { TemplateLook } from '../utils/template-look';
import SectionPreview from './SectionPreview.vue';

/**
 * La pagina completa (todos sus bloques, uno bajo otro) con el aspecto de la plantilla. Un clic en un bloque lo abre para
 * editarlo y un clic en un texto, foto o boton lleva directo a su campo. Con teclado: Tab entre bloques y Enter para abrir.
 */
defineProps<{
  sections: ContentSection[];
  keyOf: (section: ContentSection) => string;
  drafts: Record<string, Record<string, unknown>>;
  openKey: string;
  focus: string;
  lang: Locale;
  look: TemplateLook;
  mobile: boolean;
  images: Record<string, string>;
}>();
const emit = defineEmits<{ pick: [section: ContentSection, field: string] }>();
const { t, locale } = useI18n();
const title = (section: ContentSection) => (locale.value === 'en' && section.label.en ? section.label.en : section.label.es);
</script>

<template>
  <div class="pv">
    <div
      v-for="section in sections"
      :key="keyOf(section)"
      class="pv-block"
      :class="{ on: openKey === keyOf(section) }"
      :data-block="keyOf(section)"
      tabindex="0"
      role="button"
      :aria-pressed="openKey === keyOf(section)"
      :aria-label="t('content.editBlock', { name: title(section) })"
      @keydown.enter.self.prevent="emit('pick', section, '')"
      @keydown.space.self.prevent="emit('pick', section, '')"
    >
      <span class="pv-tag">{{ title(section) }}</span>
      <SectionPreview
        :section="section"
        :draft="drafts[keyOf(section)] ?? {}"
        :lang="lang"
        :focus="openKey === keyOf(section) ? focus : ''"
        :look="look"
        :mobile="mobile"
        :images="images"
        @pick="emit('pick', section, $event)"
      />
    </div>
  </div>
</template>
