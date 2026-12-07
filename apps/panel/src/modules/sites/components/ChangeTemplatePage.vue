<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { env } from '@/config/env';
import { useChangeTemplate } from '../composables/useChangeTemplate';
import type { TemplateSummary } from '../services/sites.service';
import { templateLook } from '../utils/template-look';
import BrandColorCard from './BrandColorCard.vue';
import ColorModeCard from './ColorModeCard.vue';
import TemplateThumb from './TemplateThumb.vue';
import TemplatePreview from './TemplatePreview.vue';
import TransitionCard from './TransitionCard.vue';

const { t, locale } = useI18n();
const route = useRoute();
const { site, tab, tabs, visible, loading, busyId, error, applied, isCurrent, canApply, load, apply } = useChangeTemplate(String(route.params.siteId));
const label = (text: { es: string; en?: string }) => (locale.value === 'en' && text.en ? text.en : text.es);
const previewUrl = (id: string) => `${env.sitesBaseUrl.replace(/\/$/, '')}/preview/${encodeURIComponent(id)}`;
const look = (tpl: TemplateSummary) => templateLook(tpl.id, site.value?.theme.primary ?? '');
const appliedName = computed(() => {
  const found = visible.value.find((tpl) => tpl.id === applied.value);
  return found ? label(found.name) : '';
});

function recolor(primary: string) {
  if (site.value) site.value = { ...site.value, theme: { ...site.value.theme, primary } };
}

/** La plantilla que se mira en grande y si ya se pidio confirmar el cambio. */
const selectedId = ref('');
const confirming = ref(false);
const selected = computed(() => visible.value.find((tpl) => tpl.id === selectedId.value) ?? null);
const open = (tpl: TemplateSummary, confirm = false) => {
  selectedId.value = tpl.id;
  confirming.value = confirm;
};
const close = () => {
  selectedId.value = '';
  confirming.value = false;
};
async function confirmApply() {
  if (!selected.value) return;
  await apply(selected.value.id);
  close();
}
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <h2 class="text-xl font-bold">{{ t('template.heading') }}</h2>
      <p class="hint">{{ t('template.help') }}</p>
    </header>
    <!-- El color de la marca se elige junto al diseño: las miniaturas de abajo se tiñen con el color elegido. -->
    <BrandColorCard :site-id="String(route.params.siteId)" @changed="recolor" />
    <ColorModeCard :site-id="String(route.params.siteId)" />
    <!-- La animacion entre paginas es parte del diseño: va aqui, junto a la plantilla, para encontrarla a primera vista. -->
    <TransitionCard :site-id="String(route.params.siteId)" />

    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>
    <p v-if="applied && appliedName" class="alert !bg-[var(--okb)] !text-[var(--ok)] flex flex-wrap items-center justify-between gap-2" role="status">
      <span>{{ t('template.appliedNamed', { name: appliedName }) }}</span>
      <a v-if="site && site.status === 'PUBLISHED' && !site.suspended" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('sites.open') }} ↗</a>
    </p>

    <template v-if="site && !loading">
      <div class="flex flex-wrap gap-2" role="tablist" :aria-label="t('template.tabsLabel')">
        <button v-for="entry in tabs" :key="entry.category" type="button" role="tab" class="btn !min-h-10" :class="{ 'btn-quiet': tab !== entry.category }" :aria-selected="tab === entry.category" @click="tab = entry.category">
          {{ t(`template.tabs.${entry.category}`) }} <span class="chip">{{ entry.count }}</span>
          <span v-if="entry.category === site.category" class="chip chip-accent">{{ t('template.yours') }}</span>
        </button>
      </div>
      <p v-if="tab && tab !== site.category && tab !== 'tienda'" class="alert !bg-[var(--acc-soft)] !text-[var(--acc-text)]" role="note">
        {{ t('template.otherType') }} <RouterLink to="/sitios/nuevo">{{ t('template.createNew') }}</RouterLink>
      </p>
      <p v-if="tab === 'tienda'" class="hint" role="note">{{ t('template.storeNote') }}</p>

      <ul class="grid gap-4 p-0 m-0 list-none grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]">
        <li v-for="tpl in visible" :key="tpl.id" class="card grid gap-3 content-start !p-3.5" :class="{ 'ring-2 ring-[var(--acc)]': isCurrent(tpl) }">
          <button type="button" class="bg-transparent border-0 p-0 cursor-pointer text-left" :aria-label="t('template.openLarge', { name: label(tpl.name) })" @click="open(tpl)"><TemplateThumb :template-id="tpl.id" :title="label(tpl.name)" :look="look(tpl)" :brand="site.theme.primary" /></button>
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-lg font-bold">{{ label(tpl.name) }}</h3>
            <span v-if="isCurrent(tpl)" class="chip chip-accent">✓ {{ t('template.current') }}</span>
            <span v-else-if="tpl.minPlan" class="chip">{{ t('sites.needsPlan', { plan: tpl.minPlan }) }}</span>
          </div>
          <p class="hint">{{ label(tpl.description) }}</p>
          <div class="flex gap-2 mt-auto">
            <button class="btn btn-quiet flex-1" type="button" @click="open(tpl)">{{ t('template.preview') }}</button>
            <button v-if="canApply(tpl)" class="btn flex-1" type="button" :disabled="busyId !== null" @click="open(tpl, true)">{{ t('template.useShort') }}</button>
          </div>
        </li>
      </ul>
      <p v-if="visible.length === 0" class="card hint">{{ t('sites.noTemplates') }}</p>
    </template>

    <TemplatePreview
      v-if="selected && site"
      :name="label(selected.name)"
      :site-name="site.name"
      :look="look(selected)"
      :can-apply="canApply(selected)"
      :confirming="confirming"
      :busy="busyId !== null"
      :template-id="selected.id"
      :brand="site.theme.primary"
      :example-url="previewUrl(selected.id)"
      @close="close"
      @ask="confirming = true"
      @cancel="confirming = false"
      @confirm="confirmApply"
    />
  </section>
</template>
