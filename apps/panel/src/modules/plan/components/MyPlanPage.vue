<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { BILLING_PERIODS, formatMoney, isCurrency, PLAN_LIMIT_KEYS, type PlanLimitKey } from '@app/shared';
import { useMyPlan } from '../composables/useMyPlan';
import type { Plan } from '../services/plan.service';

const { t, locale } = useI18n();
const data = useMyPlan(String(useRoute().params.siteId));
const { plans, site, loading, error } = data;
const lang = () => (locale.value === 'en' ? 'en' : 'es');
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);
const keys = Object.keys(PLAN_LIMIT_KEYS) as PlanLimitKey[];
const limit = (plan: Plan, key: PlanLimitKey) => {
  const value = plan.limits[key];
  if (typeof value === 'boolean') return value ? '✓' : '—';
  return value === null ? t('plan.unlimited') : String(value);
};
const price = (plan: Plan, period: (typeof BILLING_PERIODS)[number]) => {
  const amount = plan.prices[period];
  return amount === null ? null : formatMoney(amount, isCurrency(plan.currency) ? plan.currency : 'USD', lang());
};
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <h2 class="text-xl font-bold">{{ t('plan.title') }}</h2>
      <p v-if="site" class="hint">{{ t('plan.current', { plan: text(site.plan.name) }) }}</p>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="site">
      <p v-if="!plans.billingEnabled" class="alert !bg-[var(--okb)] !text-[var(--ok)]" role="status">{{ t('plan.beta') }}</p>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <article v-for="plan in plans.items" :key="plan.code" class="card grid gap-4 content-start" :style="plan.code === site.plan.code ? { outline: '2px solid var(--acc)' } : {}">
          <header class="grid gap-1">
            <div class="flex items-center justify-between gap-2"><h3 class="text-lg font-bold">{{ text(plan.name) }}</h3><span v-if="plan.code === site.plan.code" class="chip chip-accent">{{ t('plan.yours') }}</span></div>
            <ul class="p-0 m-0 list-none grid gap-0.5">
              <li v-for="period in BILLING_PERIODS" :key="period" class="hint">
                <template v-if="price(plan, period)">{{ price(plan, period) }} / {{ t(`plan.period.${period}`) }}</template>
              </li>
              <li v-if="BILLING_PERIODS.every((period) => price(plan, period) === null)" class="hint">{{ t('plan.free') }}</li>
            </ul>
          </header>
          <dl class="grid gap-2 m-0">
            <div v-for="key in keys" :key="key" class="flex justify-between gap-3 text-sm"><dt class="hint">{{ text(PLAN_LIMIT_KEYS[key].label) }}</dt><dd class="m-0 font-semibold">{{ limit(plan, key) }}</dd></div>
          </dl>
        </article>
      </div>
    </template>
  </section>
</template>
