<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { session } from '@/modules/auth';
import { useAdminUsers } from '../composables/useAdminUsers';
import type { AdminUser } from '../services/admin.service';
import AdminPager from './AdminPager.vue';

const { t, locale } = useI18n();
const data = useAdminUsers();
const { items, q, status, page, pageCount, loading, error, busy, actionError } = data;
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale.value === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'medium', timeStyle: 'short' }) : t('admin.never'));

function toggle(user: AdminUser) {
  if (user.status === 'SUSPENDED') return data.setStatus(user, 'ACTIVE');
  const reason = window.prompt(t('admin.userReason'));
  if (reason === null) return undefined;
  return data.setStatus(user, 'SUSPENDED', reason);
}
</script>

<template>
  <section class="grid gap-4">
    <form class="flex gap-2 flex-wrap" role="search" @submit.prevent="data.search()">
      <input v-model="q" class="input !w-64" type="search" maxlength="100" :placeholder="t('admin.usersSearch')" :aria-label="t('admin.usersSearch')" />
      <select v-model="status" class="input !w-auto" :aria-label="t('admin.filter')">
        <option value="">{{ t('admin.all') }}</option>
        <option value="ACTIVE">{{ t('admin.active') }}</option>
        <option value="SUSPENDED">{{ t('admin.suspendedUser') }}</option>
      </select>
      <button class="btn btn-quiet" type="submit">{{ t('clients.searchGo') }}</button>
    </form>
    <p v-if="error || actionError" class="alert" role="alert">{{ error || actionError }} <button v-if="error" class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="!error">
      <p v-if="items.length === 0" class="card hint">{{ t('admin.usersNone') }}</p>
      <ul v-else class="grid gap-3 p-0 m-0 list-none">
        <li v-for="user in items" :key="user.id" class="card flex flex-wrap items-center justify-between gap-3">
          <div class="grid gap-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <strong>{{ user.name }}</strong>
              <span v-if="user.roles.includes('ADMIN')" class="chip chip-accent">ADMIN</span>
              <span v-if="user.status === 'SUSPENDED'" class="chip">{{ t('admin.suspendedUser') }}</span>
              <span class="chip" :class="{ 'chip-ok': user.twoFactorEnabled }">2FA {{ user.twoFactorEnabled ? '✓' : '—' }}</span>
            </div>
            <span class="hint">{{ user.email }}</span>
            <span class="hint">{{ t('admin.lastLogin') }}: {{ when(user.lastLoginAt) }}</span>
          </div>
          <button v-if="user.id !== session.user?.id" class="btn !min-h-10" :class="user.status === 'SUSPENDED' ? '' : 'btn-quiet'" type="button" :disabled="busy.includes(user.id)" @click="toggle(user)">{{ user.status === 'SUSPENDED' ? t('admin.reactivate') : t('admin.suspend') }}</button>
        </li>
      </ul>
      <AdminPager :page="page" :page-count="pageCount" :disabled="loading" @go="data.goTo" />
    </template>
  </section>
</template>
