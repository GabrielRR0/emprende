<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSiteBrand } from '../composables/useSiteBrand';
import TemplateFrame from './TemplateFrame.vue';

const props = defineProps<{ siteId: string }>();
const emit = defineEmits<{ changed: [primary: string] }>();
const { t } = useI18n();
const { site, color, loading, saving, error, saved, valid, dirty, pick, load, save } = useSiteBrand(props.siteId);
// Avisa a la pagina que lo muestra para que las miniaturas cambien al color nuevo sin recargar.
watch(() => site.value?.theme.primary, (primary) => primary && emit('changed', primary));
// Los primeros seis son la paleta crema y bronce de la plantilla «Belleza y accesorios» (bronce, dorado, cobre, café, café oscuro y nude).
const COLORS = ['#7e5319', '#b8894a', '#a8754a', '#5a4330', '#2b211a', '#d9bc9b', '#7c3aed', '#4f46e5', '#2563eb', '#0891b2', '#059669', '#65a30d', '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#be123c', '#171717'];
</script>

<template>
  <div class="card grid gap-5">
    <div class="grid gap-1">
      <h3 class="text-lg font-bold">{{ t('brand.title') }}</h3>
      <p class="hint">{{ t('brand.help') }}</p>
    </div>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>
    <div v-if="site" class="flex flex-wrap gap-6 items-start">
      <div class="grid gap-4 flex-[1_1_260px] min-w-0">
        <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t('brand.title')">
          <button
            v-for="swatch in COLORS"
            :key="swatch"
            type="button"
            role="radio"
            class="swatch"
            :aria-checked="color.toLowerCase() === swatch"
            :aria-label="swatch"
            :style="{ background: swatch, borderRadius: '99px', outline: color.toLowerCase() === swatch ? '3px solid var(--ink)' : 'none', outlineOffset: '2px' }"
            @click="pick(swatch)"
          ></button>
        </div>
        <div class="flex items-end gap-3 flex-wrap">
          <label class="field">{{ t('brand.custom') }}
            <input class="h-11 w-20 rounded-xl border-0 bg-transparent" type="color" :value="valid ? color : site.theme.primary" @input="pick(($event.target as HTMLInputElement).value)" />
          </label>
          <label class="field flex-1 min-w-32">{{ t('brand.hex') }}
            <input class="input" :value="color" maxlength="7" spellcheck="false" :aria-invalid="!valid" @input="pick(($event.target as HTMLInputElement).value)" />
          </label>
        </div>
        <p v-if="!valid" class="alert" role="alert">{{ t('brand.invalid') }}</p>
        <p class="hint">{{ t('brand.note') }}</p>
        <div class="flex items-center gap-3 flex-wrap">
          <button class="btn" type="button" :disabled="saving || !dirty" @click="save">{{ saving ? t('common.loading') : t('brand.save') }}</button>
          <span v-if="saved" class="chip chip-ok" role="status">{{ t('brand.saved') }}</span>
          <span v-else-if="dirty" class="chip chip-accent">{{ t('content.unsaved') }}</span>
        </div>
      </div>
      <div class="flex-[1.3_1_320px] min-w-0 grid gap-2">
        <TemplateFrame :template-id="site.templateId" :title="t('brand.previewTitle')" :height="300" :brand="valid ? color : site.theme.primary" />
        <p class="hint">{{ t('brand.previewHint') }}</p>
      </div>
    </div>
  </div>
</template>
