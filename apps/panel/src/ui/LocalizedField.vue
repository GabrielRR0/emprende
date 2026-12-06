<script setup lang="ts">
import type { LocalizedText } from '@app/shared';

/** Un texto en espanol (obligatorio) y, si el sitio ofrece ingles, el ingles (opcional). */
const props = defineProps<{ modelValue: LocalizedText; label: string; english: boolean; maxlength?: number; required?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: LocalizedText] }>();

const set = (key: 'es' | 'en', value: string) => {
  const next: LocalizedText = { ...props.modelValue, [key]: value };
  // El ingles vacio no se guarda: es "sin traduccion", no un texto en blanco.
  if (!next.en?.trim()) delete next.en;
  emit('update:modelValue', next);
};
</script>

<template>
  <div class="grid gap-2">
    <label class="field">{{ label }} (ES)
      <input class="input" :value="modelValue.es" :maxlength="maxlength" :required="required" @input="set('es', ($event.target as HTMLInputElement).value)" />
    </label>
    <label v-if="english" class="field">{{ label }} (EN)
      <input class="input" :value="modelValue.en ?? ''" :maxlength="maxlength" @input="set('en', ($event.target as HTMLInputElement).value)" />
    </label>
  </div>
</template>
