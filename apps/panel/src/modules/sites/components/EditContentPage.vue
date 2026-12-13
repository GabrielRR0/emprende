<script setup lang="ts">
import type { Locale } from '@app/shared';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { useSiteContent } from '../composables/useSiteContent';
import { templateLook } from '../utils/template-look';
import SectionEditor from './SectionEditor.vue';
import { env } from '@/config/env';
import { useLivePreview } from '../composables/useLivePreview';
import { buildSiteData } from '../utils/site-data';
import { fieldSelector, topField } from '../utils/preview-pick';
import LivePreview from './LivePreview.vue';
import PagePreview from './PagePreview.vue';

const { t, te } = useI18n();
const route = useRoute();
const view = useSiteContent(String(route.params.siteId), { autosave: true });
const { data, site, drafts, images, loading, error, saving, savedKey, sectionErrors, pageBusy, saveState } = view;
const anyDirty = view.anyDirty;

const current = ref('');
const openKey = ref('');
const lang = ref<Locale>('es');
const focus = ref('');
const mobile = ref(false);
/** En pantallas angostas solo cabe una cosa a la vez: se alterna entre editar y ver. En pantallas anchas se ven las dos. */
const pane = ref<'edit' | 'view'>('edit');
/** 'real' = la plantilla escogida pintada por el servidor de sitios; 'quick' = dibujo rapido donde se hace clic para editar. */
const previewMode = ref<'real' | 'quick'>(env.templatePreview ? 'real' : 'quick');
/** Campo exacto ("items.2.title") para resaltarlo en la plantilla real; `focus` guarda solo el de primer nivel (vista rapida). */
const focusPath = ref('');
const liveBox = ref<InstanceType<typeof LivePreview> | null>(null);
const page = computed(() => data.value?.pages.find((item) => item.key === current.value) ?? data.value?.pages[0]);
const keyOf = (section: { key: string }) => `${page.value?.key}/${section.key}`;
const openSection = computed(() => page.value?.sections.find((section) => keyOf(section) === openKey.value) ?? page.value?.sections[0]);
const siteData = computed(() => (site.value && data.value ? buildSiteData(site.value, data.value, drafts) : null));
const live = useLivePreview(siteData, computed(() => page.value?.key ?? 'home'), lang, { enabled: env.templatePreview });
const look = computed(() => templateLook(site.value?.templateId ?? data.value?.templateId ?? '', site.value?.theme.primary ?? ''));
const hasEnglish = computed(() => data.value?.locales.includes('en') ?? false);
const pageName = (key: string) => (te(`content.pages.${key}`) ? t(`content.pages.${key}`) : key);
const status = computed(() => t(`content.state.${saveState.value}`));
const previewBox = ref<HTMLElement | null>(null);
/** Abre un bloque (sin cerrarlo si ya estaba abierto) y, si vino de un clic en la vista previa, lleva el cursor a su campo. */
async function choose(section: { key: string }, field = '') {
  pane.value = 'edit';
  openKey.value = keyOf(section);
  focus.value = topField(field);
  focusPath.value = field;
  await nextTick();
  const control = field ? document.querySelector<HTMLElement>(fieldSelector(section.key, field)) : null;
  if (control) {
    control.scrollIntoView({ block: 'center', behavior: 'smooth' });
    control.focus({ preventScroll: true });
  }
}
// Al abrir un bloque desde la lista de la izquierda, la vista previa baja hasta el.
watch(openKey, async (key) => {
  if (previewMode.value === 'real') liveBox.value?.scrollTo(key.split('/')[1] ?? '');
  await nextTick();
  previewBox.value?.querySelector(`[data-block="${key}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
/** Al enfocar un campo del editor se marca en la vista previa; el de una lista se marca entero (la fila exacta no se sabe aqui). */
function onFieldFocus(section: { key: string }, key: string) {
  focus.value = key;
  focusPath.value = key;
}
/** Clic en la plantilla real: la seccion y, si se toco un texto o foto, su campo. */
function pickLive(sectionKey: string, field: string) {
  const section = page.value?.sections.find((item) => item.key === sectionKey);
  if (section) void choose(section, field);
}
const toggle = (section: { key: string }) => {
  openKey.value = openKey.value === keyOf(section) ? '' : keyOf(section);
  focus.value = '';
  focusPath.value = '';
};

// Avisar antes de perder lo escrito: cambiar de pantalla o cerrar la pestana con cambios sin guardar.
const warn = (event: BeforeUnloadEvent) => anyDirty.value && event.preventDefault();
onMounted(() => window.addEventListener('beforeunload', warn));
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn));
// Al salir se guarda lo pendiente; solo se pregunta si algo no pudo guardarse (campo obligatorio vacio o error del servidor).
onBeforeRouteLeave(async () => {
  await view.flush();
  return !anyDirty.value || window.confirm(t('content.leave'));
});
</script>

<template>
  <section class="grid gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="grid gap-1">
        <h2 class="text-xl font-bold">{{ t('content.title') }}</h2>
        <p class="hint">{{ t('content.help') }}</p>
      </div>
      <span class="save-state" :data-state="saveState" role="status"><i aria-hidden="true" />{{ status }}</span>
    </header>

    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="view.load">{{ t('common.retry') }}</button></p>

    <template v-if="data && page">
      <div class="flex flex-wrap gap-2" role="tablist" :aria-label="t('content.pagesLabel')">
        <button v-for="item in data.pages" :key="item.key" type="button" role="tab" class="btn !min-h-10" :class="{ 'btn-quiet': item.key !== page.key }" :aria-selected="item.key === page.key" @click="current = item.key; openKey = ''">
          {{ pageName(item.key) }}<span v-if="!item.enabled" class="chip">{{ t('content.hidden') }}</span>
        </button>
      </div>

      <div v-if="!page.required" class="card flex items-center gap-3">
        <button type="button" class="sw" role="switch" :aria-checked="page.enabled" :aria-labelledby="'page-sw-label'" :disabled="pageBusy !== null" @click="view.setPageEnabled(page.key, !page.enabled)"><i /></button>
        <span id="page-sw-label" class="grid text-sm"><strong>{{ t('content.showPage', { page: pageName(page.key) }) }}</strong><span class="hint">{{ page.enabled ? t('content.pageShown') : t('content.pageHiddenState') }}</span></span>
      </div>

      <div v-if="page.enabled" class="lg:hidden">
        <div class="seg w-full" role="group" :aria-label="t('content.paneLabel')">
          <button type="button" class="seg-btn flex-1" :aria-pressed="pane === 'edit'" @click="pane = 'edit'">{{ t('content.paneEdit') }}</button>
          <button type="button" class="seg-btn flex-1" :aria-pressed="pane === 'view'" @click="pane = 'view'">{{ t('content.paneView') }}</button>
        </div>
      </div>

      <div v-if="page.enabled" class="flex flex-wrap gap-5 items-start">
        <div class="grid gap-3 min-w-0" :class="[previewMode === 'real' ? 'flex-[1_1_340px]' : 'flex-[1_1_420px]', { 'max-lg:hidden': pane === 'view' }]">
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
            @toggle="toggle(section)"
            @save="view.save(page.key, section.key)"
            @discard="view.discard(page.key, section.key)"
            @focus="onFieldFocus(section, $event)"
            @blur="focus = ''"
          >
            <template #extra="{ section: current }"><slot name="section-extra" :section="current" /></template>
          </SectionEditor>
        </div>

        <aside class="grid gap-3 min-w-0 lg:sticky lg:top-5 max-lg:w-full" :class="[previewMode === 'real' ? 'flex-[1.8_1_460px]' : 'flex-[1.2_1_380px]', { 'max-lg:hidden': pane === 'edit' }]" :aria-label="t('content.previewLabel')">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-sm font-semibold inline-flex items-center gap-2"><span class="inline-block h-2 w-2 rounded-full" style="background: var(--ok)"></span>{{ t('content.preview') }}</span>
            <div v-if="env.templatePreview" class="flex gap-1" role="group" :aria-label="t('content.previewModeLabel')">
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': previewMode !== 'real' }" :aria-pressed="previewMode === 'real'" @click="previewMode = 'real'">{{ t('content.previewReal') }}</button>
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': previewMode !== 'quick' }" :aria-pressed="previewMode === 'quick'" @click="previewMode = 'quick'">{{ t('content.previewQuick') }}</button>
            </div>
            <div class="flex gap-1" role="group" :aria-label="t('content.deviceLabel')">
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': mobile }" :aria-pressed="!mobile" @click="mobile = false">{{ t('content.desktop') }}</button>
              <button type="button" class="btn !min-h-9" :class="{ 'btn-quiet': !mobile }" :aria-pressed="mobile" @click="mobile = true">{{ t('content.mobile') }}</button>
            </div>
          </div>
          <div v-if="previewMode === 'real'" class="card !p-3 grid justify-items-center" style="background: var(--fill)">
            <div class="w-full transition-[max-width] duration-300" :style="{ maxWidth: mobile ? '340px' : '100%' }">
              <LivePreview ref="liveBox" :src="live.src.value" :state="live.state.value" :mobile="mobile" :title="t('content.preview')" :height="640" :section="openSection?.key ?? ''" :field="focusPath" @retry="live.retry()" @pick="pickLive" />
            </div>
          </div>
          <div v-else ref="previewBox" class="card !p-3 grid justify-items-center lg:max-h-[calc(100vh-9rem)] overflow-y-auto" style="background: var(--fill)">
            <div class="w-full transition-[max-width] duration-300" :style="{ maxWidth: mobile ? '340px' : '100%' }">
              <PagePreview :sections="page.sections" :key-of="keyOf" :drafts="drafts" :open-key="openSection ? keyOf(openSection) : ''" :focus="focus" :lang="lang" :look="look" :mobile="mobile" :images="images" @pick="choose" />
            </div>
          </div>
          <p class="hint" role="status">{{ previewMode === 'real' ? t('content.previewRealNote') : focus ? t('content.editingField', { field: te(`content.fields.${focus}`) ? t(`content.fields.${focus}`) : focus }) : t('content.previewIdle') }}</p>
        </aside>
      </div>
      <p v-else class="card hint">{{ t('content.pageOff') }}</p>
    </template>
  </section>
</template>
