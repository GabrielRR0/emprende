<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { PAYMENT_LIMITS } from '@app/shared';
import { usePaymentMethods } from '../composables/usePaymentMethods';
import type { PaymentMethod, PaymentMethodInput } from '../services/payments.service';
import PaymentMethodForm from './PaymentMethodForm.vue';

const { t, locale } = useI18n();
const route = useRoute();
const data = usePaymentMethods(String(route.params.siteId));
const { types, methods, loading, busy, error } = data;
/** Que se esta editando: nada, uno nuevo (null) o uno existente. */
const editing = ref<{ item: PaymentMethod | null } | null>(null);
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);

async function save(typeCode: string, input: PaymentMethodInput) {
  if (editing.value && (await data.save(editing.value.item?.id ?? null, typeCode, input))) editing.value = null;
}
async function remove(method: PaymentMethod) {
  if (busy.value || !window.confirm(t('payments.confirmRemove', { name: method.label }))) return;
  await data.remove(method.id);
}
</script>

<template>
  <section class="grid gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="grid gap-1">
        <h2 class="text-xl font-bold">{{ t('payments.title') }}</h2>
        <p class="hint">{{ t('payments.help') }}</p>
      </div>
      <button v-if="!editing" class="btn" type="button" :disabled="methods.length >= PAYMENT_LIMITS.methodsPerSite || types.length === 0" @click="editing = { item: null }">+ {{ t('payments.add') }}</button>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else>
      <PaymentMethodForm v-if="editing" :key="editing.item?.id ?? 'new'" :types="types" :initial="editing.item" :busy="busy" @save="save" @cancel="editing = null" />
      <template v-else>
        <p v-if="methods.length === 0" class="card hint">{{ t('payments.none') }}</p>
        <ul v-else class="grid gap-3 p-0 m-0 list-none">
          <li v-for="method in methods" :key="method.id" class="card flex flex-wrap items-center justify-between gap-3" :style="{ opacity: method.active ? 1 : 0.65 }">
            <div class="grid gap-1">
              <strong>{{ method.label }}<span v-if="!method.active" class="hint"> · {{ t('payments.inactive') }}</span></strong>
              <span class="hint">{{ text(method.typeName) }}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy" @click="data.setActive(method, !method.active)">{{ method.active ? t('payments.pause') : t('payments.activate') }}</button>
              <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy" @click="editing = { item: method }">{{ t('common.edit') }}</button>
              <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy" @click="remove(method)">{{ t('common.remove') }}</button>
            </div>
          </li>
        </ul>
      </template>
    </template>
  </section>
</template>
