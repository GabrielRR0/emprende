<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useAdminSites } from '../composables/useAdminSites';
import type { AdminSite } from '../services/admin.service';

const { t, locale } = useI18n();
const data = useAdminSites();
const { items, q, filter, loading, loadingMore, error, nextCursor, busy, actionError } = data;
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);

function toggle(site: AdminSite) {
  if (site.suspended) return data.setSuspension(site, false);
  const reason = window.prompt(t('admin.sitesReason'));
  if (reason === null) return undefined;
  return data.setSuspension(site, true, reason);
}
</script>

<template>
  <section class="grid gap-4">
    <form class="flex gap-2 flex-wrap" role="search" @submit.prevent="data.load()">
      <input v-model="q" class="input !w-64" type="search" maxlength="60" :placeholder="t('admin.sitesSearch')" :aria-label="t('admin.sitesSearch')" />
      <select v-model="filter" class="input !w-auto" :aria-label="t('admin.filter')">
        <option value="">{{ t('admin.all') }}</option>
        <option value="published">{{ t('sites.published') }}</option>
        <option value="draft">{{ t('sites.draft') }}</option>
        <option value="suspended">{{ t('sites.suspended') }}</option>
      </select>
      <button class="btn btn-quiet" type="submit">{{ t('clients.searchGo') }}</button>
    </form>
    <p v-if="error || actionError" class="alert" role="alert">{{ error || actionError }} <button v-if="error" class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="!error">
      <p v-if="items.length === 0" class="card hint">{{ t('admin.sitesNone') }}</p>
      <ul v-else class="grid gap-3 p-0 m-0 list-none">
        <li v-for="site in items" :key="site.id" class="card flex flex-wrap items-center justify-between gap-3">
          <div class="grid gap-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <strong>{{ site.name }}</strong>
              <span class="chip" :class="site.suspended ? '' : site.status === 'PUBLISHED' ? 'chip-ok' : ''">{{ site.suspended ? t('sites.suspended') : site.status === 'PUBLISHED' ? t('sites.published') : t('sites.draft') }}</span>
              <span class="chip chip-accent">{{ text(site.plan.name) }}</span>
            </div>
            <a :href="site.url" target="_blank" rel="noopener noreferrer" class="hint">{{ site.url.replace(/^https?:\/\//, '') }} ↗</a>
            <span v-if="site.suspended && site.suspendedReason" class="hint">{{ t('admin.reason') }}: {{ site.suspendedReason }}</span>
          </div>
          <button class="btn !min-h-10" :class="site.suspended ? '' : 'btn-quiet'" type="button" :disabled="busy.includes(site.id)" @click="toggle(site)">{{ site.suspended ? t('admin.reactivate') : t('admin.suspend') }}</button>
        </li>
      </ul>
      <button v-if="nextCursor" class="btn btn-quiet self-start" type="button" :disabled="loadingMore" @click="data.more()">{{ loadingMore ? t('common.loading') : t('orders.more') }}</button>
    </template>
  </section>
</template>
