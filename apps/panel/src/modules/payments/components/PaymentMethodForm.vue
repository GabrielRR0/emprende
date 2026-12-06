<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { PAYMENT_LIMITS } from '@app/shared';
import type { PaymentMethod, PaymentMethodInput, PaymentType } from '../services/payments.service';

const props = defineProps<{ types: PaymentType[]; initial: PaymentMethod | null; busy: boolean }>();
const emit = defineEmits<{ save: [typeCode: string, input: PaymentMethodInput]; cancel: [] }>();
const { t, locale } = useI18n();

const typeCode = ref(props.initial?.typeCode ?? props.types.find((type) => type.active)?.code ?? '');
const type = computed(() => props.types.find((candidate) => candidate.code === typeCode.value));
const form = reactive({ label: props.initial?.label ?? '', active: props.initial?.active ?? true, data: { ...(props.initial?.data ?? {}) } as Record<string, string> });
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);
const missing = computed(() => (type.value?.fields ?? []).some((field) => field.required && !form.data[field.key]?.trim()));
const valid = computed(() => !!type.value && form.label.trim().length > 0 && !missing.value);

function submit() {
  if (props.busy || !valid.value || !type.value) return;
  // Solo viajan los campos del tipo elegido, sin los vacios opcionales.
  const data: Record<string, string> = {};
  for (const field of type.value.fields) if (form.data[field.key]?.trim()) data[field.key] = form.data[field.key]!.trim();
  emit('save', typeCode.value, { label: form.label.trim(), data, active: form.active });
}
</script>

<template>
  <form class="card grid gap-4" @submit.prevent="submit">
    <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
      <label class="field">{{ t('payments.type') }}
        <select v-model="typeCode" class="input" :disabled="!!initial">
          <option v-for="option in types.filter((x) => x.active || x.code === initial?.typeCode)" :key="option.code" :value="option.code">{{ text(option.name) }}</option>
        </select>
      </label>
      <label class="field">{{ t('payments.label') }}
        <input v-model="form.label" class="input" required :maxlength="PAYMENT_LIMITS.labelMax" :placeholder="t('payments.labelHint')" />
      </label>
      <label v-for="field in type?.fields ?? []" :key="field.key" class="field">{{ text(field.label) }}<span v-if="!field.required" class="hint"> ({{ t('common.optional') }})</span>
        <input v-model="form.data[field.key]" class="input" :type="field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'" :required="field.required" :maxlength="field.max" />
      </label>
      <label class="flex items-center gap-3 text-sm cursor-pointer"><input v-model="form.active" type="checkbox" /> {{ t('payments.activeHelp') }}</label>
      <p class="hint">{{ t('payments.privacy') }}</p>
      <div class="flex justify-end gap-3">
        <button class="btn btn-quiet" type="button" @click="emit('cancel')">{{ t('common.cancel') }}</button>
        <button class="btn" type="submit" :disabled="busy || !valid">{{ t('common.save') }}</button>
      </div>
    </fieldset>
  </form>
</template>
