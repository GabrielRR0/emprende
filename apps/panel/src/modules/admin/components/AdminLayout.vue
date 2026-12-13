<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { session } from '@/modules/auth';

const { t } = useI18n();
const tabs = [
  { to: 'admin-stats', label: 'adminStats.tab' },
  { to: 'admin-sites', label: 'admin.sites' },
  { to: 'admin-users', label: 'admin.users' },
  { to: 'admin-plans', label: 'admin.plans' },
  { to: 'admin-templates', label: 'admin.templates' },
  { to: 'admin-settings', label: 'admin.settings' },
  { to: 'admin-audit', label: 'admin.audit' },
] as const;
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <RouterLink to="/" class="hint">← {{ t('shell.sites') }}</RouterLink>
      <h1 class="text-2xl font-extrabold">{{ t('admin.title') }}</h1>
      <p class="hint">{{ t('admin.help') }}</p>
    </header>
    <p v-if="!session.user?.twoFactorEnabled" class="alert" role="status">{{ t('security.adminNeeds') }} <RouterLink to="/seguridad" class="font-semibold">{{ t('security.adminGo') }}</RouterLink></p>
    <nav class="flex gap-1 p-1.5 rounded-2xl self-start flex-wrap" style="background: var(--fill)" :aria-label="t('admin.title')">
      <RouterLink v-for="tab in tabs" :key="tab.to" :to="{ name: tab.to }" class="ws-tab" active-class="on">{{ t(tab.label) }}</RouterLink>
    </nav>
    <RouterView />
  </section>
</template>
