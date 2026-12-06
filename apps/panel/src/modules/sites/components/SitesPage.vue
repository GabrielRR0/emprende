<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useMySites } from '../composables/useMySites';

const { t } = useI18n();
const { sites, loading, error, load } = useMySites();
</script>

<template>
  <section class="grid gap-4">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold">{{ t('sites.title') }}</h1>
      <RouterLink class="btn" to="/sitios/nuevo">{{ t('sites.create') }}</RouterLink>
    </div>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-else-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>
    <p v-else-if="sites.length === 0" class="card hint">{{ t('sites.empty') }}</p>
    <ul v-else class="grid gap-3 p-0 m-0 list-none">
      <li v-for="site in sites" :key="site.id" class="card flex flex-wrap items-center justify-between gap-3">
        <div class="grid gap-1">
          <strong>{{ site.name }}</strong>
          <span class="hint">{{ site.slug }} · {{ t('sites.plan', { plan: site.plan.name.es }) }}</span>
        </div>
        <div class="flex items-center gap-3">
          <span class="hint">{{ site.suspended ? t('sites.suspended') : site.status === 'PUBLISHED' ? t('sites.published') : t('sites.draft') }}</span>
          <RouterLink class="btn btn-quiet" :to="`/sitios/${site.id}/ubicaciones`">{{ t('sites.locations') }}</RouterLink>
          <a v-if="site.status === 'PUBLISHED' && !site.suspended" class="btn btn-quiet" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('sites.open') }}</a>
        </div>
      </li>
    </ul>
  </section>
</template>
