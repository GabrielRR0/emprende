<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useMySites } from '../composables/useMySites';
import { templateLook } from '../utils/template-look';
import TemplateThumb from './TemplateThumb.vue';

const { t } = useI18n();
const router = useRouter();
const { sites, loading, error, load } = useMySites();
// Quien entra por primera vez (sin ningun sitio) va directo al recorrido guiado, que empieza con la bienvenida.
watch([loading, error, sites], () => {
  if (!loading.value && !error.value && sites.value.length === 0) void router.replace({ path: '/sitios/nuevo', query: { primera: '1' } });
});
const status = (site: { suspended: boolean; status: string }) => (site.suspended ? t('sites.suspended') : site.status === 'PUBLISHED' ? t('sites.published') : t('sites.draft'));
</script>

<template>
  <section class="grid gap-5">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold">{{ t('sites.title') }}</h1>
      <RouterLink class="btn" to="/sitios/nuevo">+ {{ t('sites.create') }}</RouterLink>
    </div>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-else-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>
    <p v-else-if="sites.length === 0" class="card hint">{{ t('sites.empty') }}</p>
    <ul v-else class="grid gap-4 p-0 m-0 list-none">
      <li v-for="site in sites" :key="site.id" class="card flex flex-wrap gap-5">
        <div class="w-full sm:w-64 shrink-0"><TemplateThumb :template-id="site.templateId" :title="site.name" :look="templateLook(site.templateId, site.theme.primary)" :height="160" :brand="site.theme.primary" /></div>
        <div class="grid gap-3 content-center flex-[1_1_300px] min-w-0">
          <div class="flex items-center gap-3 flex-wrap">
            <h2 class="text-xl font-bold">{{ site.name }}</h2>
            <span class="chip" :class="{ 'chip-ok': !site.suspended && site.status === 'PUBLISHED' }">● {{ status(site) }}</span>
            <span class="chip">{{ t('sites.plan', { plan: site.plan.name.es }) }}</span>
          </div>
          <span class="hint">{{ site.url.replace(/^https?:\/\//, '') }}</span>
          <div class="flex gap-3 flex-wrap">
            <RouterLink class="btn" :to="`/sitios/${site.id}`">{{ t('sites.manage') }} →</RouterLink>
            <a v-if="site.status === 'PUBLISHED' && !site.suspended" class="btn btn-quiet" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('sites.open') }} ↗</a>
          </div>
        </div>
        <div class="w-full flex flex-wrap items-center gap-2 pt-4" style="border-top: 1px solid var(--line)">
          <span class="hint">{{ t('sites.nextSteps') }}</span>
          <RouterLink class="chip chip-accent !min-h-9 no-underline" :to="`/sitios/${site.id}/contenido`">✎ {{ t('sites.nextContent') }}</RouterLink>
          <RouterLink class="chip !min-h-9 no-underline" style="color: var(--ink)" :to="`/sitios/${site.id}/plantilla`">◧ {{ t('sites.nextTemplate') }}</RouterLink>
          <RouterLink class="chip !min-h-9 no-underline" style="color: var(--ink)" :to="`/sitios/${site.id}/ubicaciones`">⌖ {{ t('sites.nextPlace') }}</RouterLink>
        </div>
      </li>
    </ul>
  </section>
</template>
