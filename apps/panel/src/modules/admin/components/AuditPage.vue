<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useAuditLog } from '../composables/useAuditLog';
import AdminPager from './AdminPager.vue';

const { t, locale } = useI18n();
const data = useAuditLog();
const { items, action, resource, page, pageCount, loading, error } = data;
const when = (iso: string) => new Date(iso).toLocaleString(locale.value === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'short', timeStyle: 'medium' });
</script>

<template>
  <section class="grid gap-4">
    <form class="flex gap-2 flex-wrap" role="search" @submit.prevent="data.search()">
      <input v-model="action" class="input !w-56" maxlength="100" :placeholder="t('admin.auditAction')" :aria-label="t('admin.auditAction')" />
      <input v-model="resource" class="input !w-48" maxlength="100" :placeholder="t('admin.auditResource')" :aria-label="t('admin.auditResource')" />
      <button class="btn btn-quiet" type="submit">{{ t('clients.searchGo') }}</button>
    </form>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="!error">
      <p v-if="items.length === 0" class="card hint">{{ t('admin.auditNone') }}</p>
      <ul v-else class="grid gap-2 p-0 m-0 list-none">
        <li v-for="entry in items" :key="entry.id" class="card !p-4 grid gap-1">
          <div class="flex flex-wrap items-center justify-between gap-2"><strong>{{ entry.action }}</strong><span class="hint">{{ when(entry.createdAt) }}</span></div>
          <span class="hint">{{ entry.user?.email ?? t('admin.anonymous') }}<template v-if="entry.resource"> · {{ entry.resource }}</template><template v-if="entry.ip"> · {{ entry.ip }}</template></span>
          <details v-if="entry.metadata"><summary class="hint cursor-pointer">{{ t('admin.details') }}</summary><pre class="text-xs overflow-x-auto m-0 mt-2">{{ JSON.stringify(entry.metadata, null, 2) }}</pre></details>
        </li>
      </ul>
      <AdminPager :page="page" :page-count="pageCount" :disabled="loading" @go="data.goTo" />
    </template>
  </section>
</template>
