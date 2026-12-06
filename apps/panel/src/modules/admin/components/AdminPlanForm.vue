<script setup lang="ts">
import { reactive, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { BILLING_PERIODS, PLAN_LIMIT_KEYS, type PlanLimitKey } from '@app/shared';
import type { AdminPlan, PlanChanges } from '../services/admin.service';
import { buildPlanChanges, formFromPlan } from '../utils/plan-form';

const props = defineProps<{ plan: AdminPlan; busy: boolean }>();
const emit = defineEmits<{ save: [changes: PlanChanges]; cancel: [] }>();
const { t, locale } = useI18n();
const form = reactive(formFromPlan(props.plan));
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);
const built = computed(() => buildPlanChanges(form, props.plan));
const problem = (key: string) => built.value.problems.some((p) => p === key);

function submit() {
  if (props.busy || !built.value.changes) return;
  emit('save', built.value.changes);
}
</script>

<template>
  <form class="card grid gap-5" @submit.prevent="submit">
    <fieldset class="grid gap-5 border-0 p-0 m-0" :disabled="busy">
      <h3 class="text-lg font-bold">{{ t('admin.planEdit', { code: plan.code }) }}</h3>
      <div class="grid gap-4 sm:grid-cols-3">
        <label class="field">{{ t('admin.planNameEs') }}<input v-model="form.nameEs" class="input" maxlength="40" required /></label>
        <label class="field">{{ t('admin.planNameEn') }}<input v-model="form.nameEn" class="input" maxlength="40" /></label>
        <label class="field">{{ t('admin.planRank') }}<input v-model="form.rank" class="input" inputmode="numeric" /><span v-if="problem('rank')" class="alert" role="alert">{{ t('admin.planRankInvalid') }}</span></label>
      </div>
      <div class="flex flex-wrap gap-6">
        <label class="flex items-center gap-2 text-sm"><input v-model="form.active" type="checkbox" /> {{ t('admin.planActive') }}</label>
        <label class="flex items-center gap-2 text-sm"><input v-model="form.isDefault" type="checkbox" /> {{ t('admin.planDefault') }}</label>
      </div>
      <div class="grid gap-3">
        <strong>{{ t('admin.planLimits') }}</strong>
        <div class="grid gap-3 sm:grid-cols-2">
          <template v-for="(def, key) in PLAN_LIMIT_KEYS" :key="key">
            <label v-if="def.kind === 'flag'" class="flex items-center gap-2 text-sm"><input v-model="form.flags[key]" type="checkbox" /> {{ text(def.label) }}</label>
            <div v-else class="field">
              {{ text(def.label) }}
              <div class="flex items-center gap-3">
                <input v-model="form.counts[key]!.value" class="input !w-32" inputmode="numeric" :disabled="form.counts[key]!.unlimited" :aria-label="text(def.label)" />
                <label class="flex items-center gap-2 text-sm font-normal"><input v-model="form.counts[key]!.unlimited" type="checkbox" /> {{ t('plan.unlimited') }}</label>
              </div>
              <span v-if="problem(`limit:${key as PlanLimitKey}`)" class="alert" role="alert">{{ t('admin.planLimitInvalid') }}</span>
            </div>
          </template>
        </div>
      </div>
      <div class="grid gap-3">
        <strong>{{ t('admin.planPrices', { currency: plan.currency }) }}</strong>
        <div class="grid gap-3 sm:grid-cols-3">
          <label v-for="period in BILLING_PERIODS" :key="period" class="field">{{ t(`plan.period.${period}`) }}
            <input v-model="form.prices[period]" class="input" inputmode="decimal" :placeholder="t('admin.planNotOffered')" />
            <span v-if="problem(`price:${period}`)" class="alert" role="alert">{{ t('products.priceInvalid') }}</span>
          </label>
        </div>
        <p class="hint">{{ t('admin.planPricesHelp') }}</p>
      </div>
      <p class="hint">{{ t('admin.planTwoFactor') }}</p>
      <div class="flex justify-end gap-3">
        <button class="btn btn-quiet" type="button" @click="emit('cancel')">{{ t('common.cancel') }}</button>
        <button class="btn" type="submit" :disabled="busy || !built.changes">{{ t('common.save') }}</button>
      </div>
    </fieldset>
  </form>
</template>
