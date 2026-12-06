<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useAdminTemplates } from '../composables/useAdminTemplates';

const { t, locale } = useI18n();
const { items, loading, error, busy, actionError, load, setFlags } = useAdminTemplates();
const text = (value: { es: string; en?: string }) => (locale.value === 'en' && value.en ? value.en : value.es);
</script>

<template>
  <section class="grid gap-4">
    <p class="hint">{{ t('admin.templatesHelp') }}</p>
    <p v-if="error || actionError" class="alert" role="alert">{{ error || actionError }} <button v-if="error" class="btn btn-quiet !py-1" type="button" @click="load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <ul v-else-if="!error" class="grid gap-3 p-0 m-0 list-none">
      <li v-for="template in items" :key="template.id" class="card flex flex-wrap items-center justify-between gap-3" :style="{ opacity: template.active ? 1 : 0.65 }">
        <div class="grid gap-1">
          <div class="flex items-center gap-2 flex-wrap">
            <strong>{{ text(template.name) }}</strong>
            <span class="chip">{{ template.category }}</span>
            <span v-if="template.minPlan" class="chip chip-accent">{{ template.minPlan }}</span>
            <span v-if="template.featured" class="chip chip-ok">★ {{ t('admin.featured') }}</span>
            <span v-if="!template.active" class="chip">{{ t('admin.inactive') }}</span>
            <span v-if="!template.available" class="chip">{{ t('admin.retired') }}</span>
          </div>
          <span class="hint">{{ template.id }} · {{ t('admin.templateSites', { n: template.sites }, template.sites) }}</span>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy.includes(template.id)" @click="setFlags(template, { featured: !template.featured })">{{ template.featured ? t('admin.unfeature') : t('admin.feature') }}</button>
          <button class="btn !min-h-10" :class="template.active ? 'btn-quiet' : ''" type="button" :disabled="busy.includes(template.id)" @click="setFlags(template, { active: !template.active })">{{ template.active ? t('admin.deactivate') : t('admin.activateTemplate') }}</button>
        </div>
      </li>
    </ul>
  </section>
</template>
