<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { env } from '@/config/env';
import type { TemplateLook } from '../utils/template-look';
import TemplateFrame from './TemplateFrame.vue';

/** Panel lateral con la plantilla REAL en grande (escritorio o celular) y, si se puede, el cambio con confirmacion. */
defineProps<{ name: string; templateId: string; brand?: string; siteName: string; look: TemplateLook; canApply: boolean; confirming: boolean; busy: boolean; exampleUrl: string }>();
const emit = defineEmits<{ close: []; ask: []; cancel: []; confirm: [] }>();
const { t } = useI18n();
const mobile = ref(false);

const onKey = (event: KeyboardEvent) => event.key === 'Escape' && emit('close');
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="fixed inset-0 z-50 flex justify-end" style="background: rgba(5, 3, 10, 0.55)" @click.self="emit('close')">
    <aside role="dialog" aria-modal="true" :aria-label="t('template.previewOf', { name })" class="h-full w-[680px] max-w-full overflow-auto p-5 grid gap-4 content-start" style="background: var(--bg); border-left: 1px solid var(--line)">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-xl font-bold">{{ name }}</h2>
        <button class="btn btn-quiet !min-h-10 !min-w-10 !px-0" type="button" :aria-label="t('template.close')" @click="emit('close')">✕</button>
      </div>
      <div class="flex gap-1" role="group" :aria-label="t('content.deviceLabel')">
        <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': mobile }" :aria-pressed="!mobile" @click="mobile = false">{{ t('content.desktop') }}</button>
        <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': !mobile }" :aria-pressed="mobile" @click="mobile = true">{{ t('content.mobile') }}</button>
      </div>
      <div class="grid justify-items-center">
        <div class="w-full transition-[max-width] duration-300" :style="{ maxWidth: mobile ? '300px' : '100%' }">
          <TemplateFrame v-if="env.templatePreview" :template-id="templateId" :title="t('template.previewOf', { name })" :width="mobile ? 390 : 1280" :height="520" :brand="brand" interactive />
          <div v-else class="alert !bg-[var(--acc-soft)] !text-[var(--acc-text)]">{{ t('template.noRealPreview') }}</div>
        </div>
      </div>
      <p class="hint">{{ t('template.previewNote') }} <a :href="exampleUrl" target="_blank" rel="noopener noreferrer">{{ t('template.fullExample') }} ↗</a></p>
      <div v-if="canApply" class="grid gap-3">
        <template v-if="confirming">
          <p class="alert !bg-[var(--acc-soft)] !text-[var(--acc-text)]">{{ t('template.confirm', { name }) }}</p>
          <div class="flex gap-2">
            <button class="btn btn-quiet flex-1" type="button" :disabled="busy" @click="emit('cancel')">{{ t('common.cancel') }}</button>
            <button class="btn flex-1" type="button" :disabled="busy" @click="emit('confirm')">{{ busy ? t('common.loading') : t('template.confirmYes') }}</button>
          </div>
        </template>
        <button v-else class="btn" type="button" @click="emit('ask')">{{ t('template.use') }}</button>
      </div>
    </aside>
  </div>
</template>
