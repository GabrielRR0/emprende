<script setup lang="ts">
import type { Locale } from '@app/shared';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { useSiteContent } from '../composables/useSiteContent';
import { templateLook } from '../utils/template-look';
import SectionEditor from './SectionEditor.vue';
import SectionPreview from './SectionPreview.vue';

const { t, te } = useI18n();
const route = useRoute();
const view = useSiteContent(String(route.params.siteId));
const { data, site, drafts, images, loading, error, saving, savedKey, sectionErrors, pageBusy, anyDirty } = view;

const current = ref('');
const openKey = ref('');
const lang = ref<Locale>('es');
const focus = ref('');
const mobile = ref(false);
const page = computed(() => data.value?.pages.find((item) => item.key === current.value) ?? data.value?.pages[0]);
const keyOf = (section: { key: string }) => `${page.value?.key}/${section.key}`;
const openSection = computed(() => page.value?.sections.find((section) => keyOf(section) === openKey.value) ?? page.value?.sections[0]);
const look = computed(() => templateLook(site.value?.templateId ?? data.value?.templateId ?? '', site.value?.theme.primary ?? ''));
const hasEnglish = computed(() => data.value?.locales.includes('en') ?? false);
const pageName = (key: string) => (te(`content.pages.${key}`) ? t(`content.pages.${key}`) : key);
const status = computed(() => (anyDirty.value ? t('content.unsaved') : t('content.allSaved')));
const toggle = (section: { key: string }) => {
  openKey.value = openKey.value === keyOf(section) ? '' : keyOf(section);
  focus.value = '';
};

// Avisar antes de perder lo escrito: cambiar de pantalla o cerrar la pestana con cambios sin guardar.
const warn = (event: BeforeUnloadEvent) => anyDirty.value && event.preventDefault();
onMounted(() => window.addEventListener('beforeunload', warn));
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn));
onBeforeRouteLeave(() => !anyDirty.value || window.confirm(t('content.leave')));
</script>

<template>
  <section class="grid gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="grid gap-1">
        <h2 class="text-xl font-bold">{{ t('content.title') }}</h2>
        <p class="hint">{{ t('content.help') }}</p>
      </div>
      <span class="hint" role="status">{{ status }}</span>
    </header>

    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="view.load">{{ t('common.retry') }}</button></p>

    <template v-if="data && page">
      <div class="flex flex-wrap gap-2" role="tablist" :aria-label="t('content.pagesLabel')">
        <button v-for="item in data.pages" :key="item.key" type="button" role="tab" class="btn !min-h-10" :class="{ 'btn-quiet': item.key !== page.key }" :aria-selected="item.key === page.key" @click="current = item.key; openKey = ''">
          {{ pageName(item.key) }}<span v-if="!item.enabled" class="chip">{{ t('content.hidden') }}</span>
        </button>
      </div>

      <label v-if="!page.required" class="card flex items-center gap-3 text-sm font-semibold">
        <input type="checkbox" :checked="page.enabled" :disabled="pageBusy !== null" @change="view.setPageEnabled(page.key, ($event.target as HTMLInputElement).checked)" />
        {{ t('content.showPage', { page: pageName(page.key) }) }}
      </label>

      <div v-if="page.enabled" class="flex flex-wrap gap-5 items-start">
        <div class="grid gap-3 min-w-0 flex-[1_1_420px]">
          <div v-if="hasEnglish" class="flex items-center gap-2 flex-wrap" role="group" :aria-label="t('content.langLabel')">
            <span class="hint">{{ t('content.editingIn') }}</span>
            <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': lang !== 'es' }" :aria-pressed="lang === 'es'" @click="lang = 'es'">{{ t('content.spanish') }}</button>
            <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': lang !== 'en' }" :aria-pressed="lang === 'en'" @click="lang = 'en'">{{ t('content.english') }}</button>
          </div>
          <p v-if="lang === 'en'" class="alert !bg-[var(--acc-soft)] !text-[var(--acc-text)]">{{ t('content.englishNote') }}</p>
          <SectionEditor
            v-for="(section, index) in page.sections"
            :key="keyOf(section)"
            :section="section"
            :draft="drafts[keyOf(section)] ?? {}"
            :step="index + 1"
            :open="openSection === section"
            :lang="lang"
            :images="images"
            :upload="view.upload"
            :dirty="view.dirty(page.key, section.key)"
            :saving="saving === keyOf(section)"
            :just-saved="savedKey === keyOf(section)"
            :error="sectionErrors[keyOf(section)] ?? ''"
            :locked="saving !== null"
            @toggle="toggle(section)"
            @save="view.save(page.key, section.key)"
            @focus="focus = $event"
            @blur="focus = ''"
          >
            <template #extra="{ section: current }"><slot name="section-extra" :section="current" /></template>
          </SectionEditor>
        </div>

        <aside v-if="openSection" class="grid gap-3 min-w-0 flex-[1.2_1_380px] lg:sticky lg:top-5" :aria-label="t('content.previewLabel')">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-sm font-semibold inline-flex items-center gap-2"><span class="inline-block h-2 w-2 rounded-full" style="background: var(--ok)"></span>{{ t('content.preview') }}<span class="hint">· {{ t('content.previewHint') }}</span></span>
            <div class="flex gap-1" role="group" :aria-label="t('content.deviceLabel')">
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': mobile }" :aria-pressed="!mobile" @click="mobile = false">{{ t('content.desktop') }}</button>
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': !mobile }" :aria-pressed="mobile" @click="mobile = true">{{ t('content.mobile') }}</button>
            </div>
          </div>
          <div class="card !p-3 grid justify-items-center" style="background: var(--fill)">
            <div class="w-full transition-[max-width] duration-300" :style="{ maxWidth: mobile ? '340px' : '100%' }">
              <SectionPreview :section="openSection" :draft="drafts[keyOf(openSection)] ?? {}" :lang="lang" :focus="focus" :look="look" :mobile="mobile" :images="images" />
            </div>
          </div>
          <p class="hint" role="status">{{ focus ? t('content.editingField', { field: te(`content.fields.${focus}`) ? t(`content.fields.${focus}`) : focus }) : t('content.previewIdle') }}</p>
        </aside>
      </div>
      <p v-else class="card hint">{{ t('content.pageOff') }}</p>
    </template>
  </section>
</template>
