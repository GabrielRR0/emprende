<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAdminStats } from '../composables/useAdminStats';
import { money, monthLabel, whenLabel } from '../utils/stats-view';
import StatBars from './StatBars.vue';

const { t, locale } = useI18n();
const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));
const { stats, loading, error, load } = useAdminStats();
const cards = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [
    { key: 'merchants', value: s.users.merchants, hint: t('adminStats.merchantsHint', { active: s.users.active, suspended: s.users.suspended }) },
    { key: 'sites', value: s.sites.total, hint: t('adminStats.sitesHint', { published: s.sites.published, draft: s.sites.draft, suspended: s.sites.suspended }) },
    { key: 'items', value: s.catalog.items, hint: t('adminStats.itemsHint', { active: s.catalog.active }) },
    { key: 'orders', value: s.orders.all, hint: t('adminStats.ordersHint', { n: s.orders.inWindow, days: s.windowDays }) },
  ];
});
const monthRows = computed(() => (stats.value?.users.byMonth ?? []).map((row) => ({ key: row.month, label: monthLabel(row.month, lang.value), count: row.count })));
const statusRows = computed(() => (stats.value?.orders.byStatus ?? []).map((row) => ({ key: row.key, label: t(`adminStats.status.${row.key}`), count: row.count })));
</script>

<template>
  <section class="grid gap-4">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <p class="hint">{{ t('adminStats.help', { days: stats?.windowDays ?? 30 }) }}</p>
      <button class="btn btn-quiet !min-h-10" type="button" :disabled="loading" @click="load()">{{ t('adminStats.refresh') }}</button>
    </div>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading && !stats" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-if="stats">
      <p v-if="stats.generatedAt" class="hint">{{ t('adminStats.updated', { when: whenLabel(stats.generatedAt, lang) }) }}</p>
      <div class="grid gap-3" style="grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr))">
        <div v-for="card in cards" :key="card.key" class="card grid gap-1">
          <span class="hint">{{ t(`adminStats.${card.key}`) }}</span>
          <strong class="text-3xl font-extrabold">{{ card.value }}</strong>
          <span class="hint">{{ card.hint }}</span>
        </div>
      </div>
      <div class="grid gap-3" style="grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr))">
        <StatBars :title="t('adminStats.byMonth')" :rows="monthRows" :empty="t('adminStats.none')" />
        <StatBars :title="t('adminStats.byStatus', { days: stats.windowDays })" :rows="statusRows" :empty="t('adminStats.none')" />
        <StatBars :title="t('adminStats.byTemplate')" :rows="stats.sites.byTemplate" :empty="t('adminStats.none')" />
        <StatBars :title="t('adminStats.byPlan')" :rows="stats.sites.byPlan" :empty="t('adminStats.none')" />
      </div>
      <div class="card grid gap-2">
        <h3 class="font-bold">{{ t('adminStats.sales', { days: stats.windowDays }) }}</h3>
        <p v-if="stats.sales.length === 0" class="hint">{{ t('adminStats.none') }}</p>
        <ul v-else class="grid gap-1 p-0 m-0 list-none">
          <li v-for="row in stats.sales" :key="row.currency" class="flex justify-between gap-3"><span>{{ row.currency }} · {{ t('adminStats.paidOrders', { n: row.orders }, row.orders) }}</span><strong>{{ money(row.total, row.currency, lang) }}</strong></li>
        </ul>
      </div>
      <div class="grid gap-3" style="grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr))">
        <div v-for="list in [{ id: 'top', title: t('adminStats.top', { days: stats.windowDays }), rows: stats.topSites }, { id: 'recent', title: t('adminStats.recent'), rows: stats.recentSites }]" :key="list.id" class="card grid gap-2 content-start">
          <h3 class="font-bold">{{ list.title }}</h3>
          <p v-if="list.rows.length === 0" class="hint">{{ t('adminStats.none') }}</p>
          <ul v-else class="grid gap-2 p-0 m-0 list-none">
            <li v-for="site in list.rows" :key="site.id" class="flex items-center justify-between gap-3 flex-wrap">
              <span class="grid"><strong>{{ site.name }}</strong><span class="hint">{{ site.slug }} · {{ site.templateId }}</span></span>
              <span v-if="site.suspended" class="chip">{{ t('adminStats.suspended') }}</span>
              <strong v-else-if="site.orders !== null">{{ t('adminStats.ordersN', { n: site.orders }, site.orders) }}</strong>
              <span v-else class="chip" :class="site.status === 'PUBLISHED' ? 'chip-ok' : ''">{{ t(site.status === 'PUBLISHED' ? 'adminStats.published' : 'adminStats.draft') }}</span>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </section>
</template>
