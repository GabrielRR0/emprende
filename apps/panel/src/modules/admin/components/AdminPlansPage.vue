<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { PLAN_LIMIT_KEYS } from '@app/shared';
import { useAdminPlans } from '../composables/useAdminPlans';
import type { AdminPlan, PlanChanges } from '../services/admin.service';
import AdminPlanForm from './AdminPlanForm.vue';

const { t, locale } = useI18n();
const data = useAdminPlans();
const { plans, loading, saving, error } = data;
const editing = ref<AdminPlan | null>(null);
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);
const summary = (plan: AdminPlan) =>
  (Object.keys(PLAN_LIMIT_KEYS) as (keyof typeof PLAN_LIMIT_KEYS)[])
    .filter((key) => PLAN_LIMIT_KEYS[key].kind === 'count')
    .map((key) => `${text(PLAN_LIMIT_KEYS[key].label)}: ${plan.limits[key] ?? t('plan.unlimited')}`)
    .slice(0, 3)
    .join(' · ');

async function save(changes: PlanChanges) {
  if (editing.value && (await data.save(editing.value.code, changes))) editing.value = null;
}
</script>

<template>
  <section class="grid gap-4">
    <p class="hint">{{ t('admin.plansHelp') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else>
      <AdminPlanForm v-if="editing" :key="editing.code" :plan="editing" :busy="saving" @save="save" @cancel="editing = null" />
      <ul v-else class="grid gap-3 p-0 m-0 list-none">
        <li v-for="plan in plans" :key="plan.code" class="card flex flex-wrap items-center justify-between gap-3" :style="{ opacity: plan.active ? 1 : 0.65 }">
          <div class="grid gap-1">
            <div class="flex items-center gap-2 flex-wrap"><strong>{{ text(plan.name) }}</strong><span class="chip">{{ plan.code }}</span><span v-if="plan.isDefault" class="chip chip-ok">{{ t('admin.planDefaultChip') }}</span><span v-if="!plan.active" class="chip">{{ t('admin.inactive') }}</span></div>
            <span class="hint">{{ summary(plan) }}</span>
          </div>
          <button class="btn btn-quiet !min-h-10" type="button" @click="editing = plan">{{ t('common.edit') }}</button>
        </li>
      </ul>
    </template>
  </section>
</template>
