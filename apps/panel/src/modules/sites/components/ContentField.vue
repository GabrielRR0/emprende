<script setup lang="ts">
import type { Locale, ScalarField } from '@app/shared';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { errorMessage } from '@/support/i18n';

/** Un campo de una seccion con el control que le toca. Muestra UN idioma a la vez (el que eligio la persona) y una ayuda "?". */
const props = defineProps<{
  id: string;
  spec: ScalarField;
  label: string;
  tip: string;
  /** Ejemplo en gris dentro del campo vacio (solo guia). */
  example?: string;
  modelValue: unknown;
  lang: Locale;
  fallback: string;
  images: Record<string, string>;
  upload: (file: File) => Promise<string>;
  /** Es obligatorio y esta vacio: se marca con su aviso (no solo con color). */
  invalid?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: unknown]; focus: []; blur: [] }>();
const { t } = useI18n();

const tipOpen = ref(false);
const uploading = ref(false);
const uploadError = ref('');
const textOf = () => ((props.modelValue as Record<string, string> | undefined)?.[props.lang] ?? '');
const setText = (value: string) => emit('update:modelValue', { ...((props.modelValue as object) ?? {}), [props.lang]: value });
const max = () => ('max' in props.spec ? props.spec.max : 300);
const required = () => 'required' in props.spec && props.spec.required === true;
const long = () => props.spec.type === 'richtext' || max() > 120;
const near = () => textOf().length > max() * 0.9;
const placeholder = () => (props.lang === 'en' && props.fallback ? t('content.untranslated', { text: props.fallback.slice(0, 40) }) : props.example || t('content.write'));

async function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || uploading.value) return;
  uploading.value = true;
  uploadError.value = '';
  try {
    emit('update:modelValue', await props.upload(file));
  } catch (e) {
    uploadError.value = errorMessage(e);
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <div class="relative grid gap-2" @focusin="emit('focus')" @focusout="emit('blur')">
    <div class="flex items-center justify-between gap-2">
      <label :for="id" class="inline-flex items-center gap-2 text-sm font-semibold">
        {{ label }}<span v-if="required()" aria-hidden="true" style="color: var(--acc-text)">*</span>
        <button
          type="button"
          class="tip-btn"
          :aria-label="t('content.helpFor', { field: label })"
          :aria-expanded="tipOpen"
          @mouseenter="tipOpen = true"
          @mouseleave="tipOpen = false"
          @focus="tipOpen = true"
          @blur="tipOpen = false"
        >?</button>
      </label>
      <span v-if="spec.type === 'text' || spec.type === 'richtext'" class="hint" :style="near() ? 'color: var(--warn)' : ''">{{ textOf().length }} / {{ max() }}</span>
    </div>
    <p v-if="invalid" :id="`${id}-err`" class="hint" style="color: var(--bad); font-weight: 600">{{ t('content.required') }}</p>
    <div v-if="tipOpen" role="tooltip" class="tip-pop">
      <strong class="block mb-0.5">{{ label }}</strong>{{ tip }}
    </div>

    <template v-if="spec.type === 'text' || spec.type === 'richtext'">
      <textarea v-if="long()" :id="id" class="input !py-3" :rows="spec.type === 'richtext' ? 5 : 3" :maxlength="max()" :value="textOf()" :placeholder="placeholder()" @input="setText(($event.target as HTMLTextAreaElement).value)"></textarea>
      <input v-else :id="id" class="input" :maxlength="max()" :value="textOf()" :placeholder="placeholder()" @input="setText(($event.target as HTMLInputElement).value)" />
      <span v-if="spec.type === 'richtext'" class="hint">{{ t('content.richHint') }}</span>
    </template>

    <template v-else-if="spec.type === 'url'">
      <input :id="id" class="input" type="url" inputmode="url" placeholder="https://" :value="(modelValue as string) ?? ''" @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)" />
    </template>

    <div v-else-if="spec.type === 'image'" class="flex items-center gap-3 flex-wrap p-3 rounded-2xl" style="border: 1.5px dashed var(--bd); background: var(--soft)">
      <img v-if="modelValue && images[modelValue as string]" :src="images[modelValue as string]" alt="" class="h-[76px] w-[76px] rounded-xl object-cover" />
      <span v-else class="h-[76px] w-[76px] rounded-xl grid place-items-center text-xs" style="background: var(--fill2); color: var(--mut)">{{ modelValue ? t('content.imageSet') : t('content.noImage') }}</span>
      <div class="grid gap-2">
        <span class="hint">{{ t('content.imageHint') }}</span>
        <div class="flex gap-2 flex-wrap">
          <label class="btn btn-quiet cursor-pointer !min-h-10" :for="id">{{ uploading ? t('common.loading') : modelValue ? t('content.imageChange') : t('content.imageAdd') }}</label>
          <input :id="id" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" :disabled="uploading" @change="pick" />
          <button v-if="modelValue" class="btn btn-quiet !min-h-10" type="button" :disabled="uploading" @click="emit('update:modelValue', '')">{{ t('content.imageRemove') }}</button>
        </div>
      </div>
      <span v-if="uploadError" class="alert w-full" role="alert">{{ uploadError }}</span>
    </div>

    <input v-else-if="spec.type === 'color'" :id="id" class="h-11 w-20 rounded-xl border-0 bg-transparent" type="color" :value="(modelValue as string) || '#7c3aed'" @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)" />

    <label v-else-if="spec.type === 'boolean'" class="flex items-center gap-2 text-sm"><input :id="id" type="checkbox" :checked="modelValue === true" @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)" /> {{ label }}</label>

    <template v-else>
      <input :id="id" class="input" type="number" :min="spec.min" :max="spec.max" :value="(modelValue as number) ?? ''" @input="emit('update:modelValue', ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value))" />
      <span class="hint">{{ t('content.numberRange', { min: spec.min, max: spec.max }) }}</span>
    </template>
  </div>
</template>
