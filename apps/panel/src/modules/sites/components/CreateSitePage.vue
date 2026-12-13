<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { THEME_MODES } from '@app/shared';
import { env } from '@/config/env';
import { LAST_STEP, TOTAL_STEPS, useCreateSite } from '../composables/useCreateSite';
import type { TemplateSummary } from '../services/sites.service';
import { templateLook } from '../utils/template-look';
import TemplatePreview from './TemplatePreview.vue';
import TemplateThumb from './TemplateThumb.vue';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const wizard = useCreateSite((site, handoff) => void router.replace(`/sitios/${site.id}/${handoff.places ? 'ubicaciones' : 'contenido'}`), route.query.primera === '1');
const { step, form, slugState, site, sites, stores, wantsStore, showAll, products, templatesLoading, busy, error, canNext, canBack, canAddProduct, categories } = wizard;
const KEYS = ['welcome', 'kind', 'name', 'template', 'style', 'product', 'contact', 'publish', 'done'] as const;
const key = computed(() => KEYS[step.value]!);
const COLORS = ['#6D3FE0', '#1F5FD0', '#0F7A4F', '#B54708', '#B03F68', '#2B211A'];
const label = (text: { es: string; en?: string }) => (locale.value === 'en' && text.en ? text.en : text.es);
const look = (tpl: TemplateSummary) => templateLook(tpl.id, form.color);
const previewUrl = (id: string) => `${env.sitesBaseUrl.replace(/\/$/, '')}/preview/${encodeURIComponent(id)}`;
const selectedTpl = computed(() => sites.value.find((tpl) => tpl.id === form.templateId) ?? stores.value.find((tpl) => tpl.id === form.templateId));
const big = ref<TemplateSummary | null>(null);
const bigIsStore = computed(() => big.value?.kind === 'store');
const useBig = () => {
  if (big.value?.kind === 'store') form.storeTemplateId = big.value.id;
  else if (big.value) wizard.pickTemplate(big.value);
  big.value = null;
};
const design = computed(() => {
  const own = sites.value.find((tpl) => tpl.id === form.templateId);
  return own ? label(own.name) : '';
});
const showPreview = computed(() => step.value >= 3 && step.value <= 7 && form.templateId !== '');
const copied = ref(false);
async function copy() {
  if (!site.value) return;
  try {
    await navigator.clipboard.writeText(site.value.url);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    copied.value = false;
  }
}
const submit = () => (step.value === LAST_STEP ? wizard.finish() : void wizard.next());
if (step.value === 3) void wizard.loadTemplates();
</script>

<template>
  <section class="onb grid gap-4" :aria-busy="busy">
    <header class="grid gap-2">
      <p class="hint" aria-live="polite">{{ step === 0 ? t('onboarding.steps.welcome') : step === LAST_STEP ? t('onboarding.steps.done') : t('onboarding.stepOf', { n: step, total: TOTAL_STEPS, name: t(`onboarding.steps.${key}`) }) }}</p>
      <div class="onb-bar" role="progressbar" :aria-label="t('onboarding.progress')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round((step / LAST_STEP) * 100)"><div :style="{ width: `${(step / LAST_STEP) * 100}%` }"></div></div>
    </header>

    <div class="flex flex-wrap gap-5 items-start">
      <div class="grid gap-4 flex-[1_1_460px] min-w-0">
        <div class="onb-guide">
          <span class="onb-avatar" aria-hidden="true">✦</span>
          <p class="onb-bubble"><strong>{{ t(`onboarding.guide.${key}.title`) }}</strong> {{ t(`onboarding.guide.${key}.text`) }}</p>
        </div>

        <Transition name="onb-step" mode="out-in">
          <form :key="step" class="card grid gap-4 onb-card" @submit.prevent="submit">
            <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
              <template v-if="step === 0">
                <h1 class="text-3xl font-extrabold">{{ t('onboarding.welcome.title') }}</h1>
                <p>{{ t('onboarding.welcome.text') }}</p>
                <div class="flex flex-wrap gap-2"><span class="chip chip-accent">{{ t('onboarding.welcome.free') }}</span><span class="chip chip-accent">{{ t('onboarding.welcome.noCard') }}</span><span class="chip chip-accent">{{ t('onboarding.welcome.changeAll') }}</span></div>
              </template>

              <template v-else-if="step === 1">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.kind.title') }}</h2>
                <div class="grid gap-3" role="radiogroup" :aria-label="t('onboarding.kind.title')">
                  <label v-for="category in categories" :key="category" class="onb-choice" :class="{ on: form.category === category }">
                    <input v-model="form.category" class="sr-only" type="radio" name="category" :value="category" @change="wizard.pickCategory(category)" />
                    <span class="grid gap-1"><strong>{{ t(`sites.categories.${category}`) }}</strong><span class="hint">{{ t(`sites.categoryHints.${category}`) }}</span></span>
                    <span v-if="form.category === category" class="onb-tick" aria-hidden="true">✓</span>
                  </label>
                </div>
              </template>

              <template v-else-if="step === 2">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.name.title') }}</h2>
                <label class="field">{{ t('sites.siteName') }}<input v-model="form.name" class="input" required minlength="2" maxlength="80" autocomplete="organization" /></label>
                <div class="grid gap-1">
                  <label class="field">{{ t('onboarding.name.address') }}
                    <input :value="form.slug" class="input" required maxlength="40" autocapitalize="none" spellcheck="false" aria-describedby="slug-state" @input="wizard.editSlug(($event.target as HTMLInputElement).value)" />
                  </label>
                  <span id="slug-state" class="hint" role="status">
                    <template v-if="slugState.kind === 'checking'">{{ t('sites.slugChecking') }}</template>
                    <template v-else-if="slugState.kind === 'free'"><span class="onb-ok">✓ {{ t('sites.slugFree') }}</span><template v-if="slugState.url"> · {{ slugState.url.replace(/^https?:\/\//, '') }}</template></template>
                    <template v-else-if="slugState.kind === 'problem'">{{ t('sites.slugProblem', { problem: slugState.problem }) }}</template>
                    <template v-else>{{ t('onboarding.name.addressHelp') }}</template>
                  </span>
                </div>
              </template>

              <template v-else-if="step === 3">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.template.title') }}</h2>
                <p class="hint">{{ showAll ? t('onboarding.template.introAll') : t('onboarding.template.introMine') }}</p>
                <p v-if="templatesLoading" class="hint" role="status">{{ t('common.loading') }}</p>
                <p v-else-if="sites.length === 0" class="hint">{{ t('sites.noTemplates') }}</p>
                <div class="onb-grid" role="radiogroup" :aria-label="t('onboarding.template.title')">
                  <div v-for="tpl in sites" :key="tpl.id" class="grid gap-1 content-start">
                    <label class="onb-tpl" :class="{ on: form.templateId === tpl.id, locked: tpl.minPlan !== null }">
                      <input v-model="form.templateId" class="sr-only" type="radio" name="template" :value="tpl.id" :disabled="tpl.minPlan !== null || (site !== null && tpl.category !== site.category)" @change="wizard.pickTemplate(tpl)" />
                      <TemplateThumb :template-id="tpl.id" :title="label(tpl.name)" :look="look(tpl)" :height="110" :brand="form.color" />
                      <strong>{{ label(tpl.name) }}</strong>
                      <span class="hint">{{ tpl.minPlan ? t('sites.needsPlan', { plan: tpl.minPlan }) : t(`sites.categories.${tpl.category}`) }}</span>
                    </label>
                    <button type="button" class="btn btn-quiet !min-h-11" :aria-label="t('onboarding.template.bigOf', { name: label(tpl.name) })" @click="big = tpl">{{ t('onboarding.template.big') }}</button>
                  </div>
                </div>
                <button v-if="!site" type="button" class="btn btn-quiet" @click="wizard.toggleAll()">{{ showAll ? t('onboarding.template.seeMine') : t('onboarding.template.seeAll', { n: wizard.siteTemplateCount.value }) }}</button>
                <div v-if="wantsStore && stores.length" class="grid gap-3 pt-4" style="border-top: 1px solid var(--line)">
                  <h3 class="text-lg font-bold">{{ t('onboarding.template.storeTitle') }}</h3>
                  <p class="hint">{{ t('onboarding.template.storeHelp') }}</p>
                  <div class="onb-grid" role="radiogroup" :aria-label="t('onboarding.template.storeTitle')">
                    <div v-for="tpl in stores" :key="tpl.id" class="grid gap-1 content-start">
                      <label class="onb-tpl" :class="{ on: form.storeTemplateId === tpl.id }">
                        <input v-model="form.storeTemplateId" class="sr-only" type="radio" name="store" :value="tpl.id" />
                        <TemplateThumb :template-id="tpl.id" :title="label(tpl.name)" :look="look(tpl)" :height="110" :brand="form.color" />
                        <strong>{{ label(tpl.name) }}</strong>
                      </label>
                      <button type="button" class="btn btn-quiet !min-h-11" :aria-label="t('onboarding.template.bigOf', { name: label(tpl.name) })" @click="big = tpl">{{ t('onboarding.template.big') }}</button>
                    </div>
                  </div>
                </div>
                <p class="hint">{{ t('onboarding.template.note') }}</p>
              </template>

              <template v-else-if="step === 4">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.style.title') }}</h2>
                <div class="grid gap-2">
                  <span class="field">{{ t('onboarding.style.color') }}</span>
                  <div class="flex flex-wrap gap-3" role="radiogroup" :aria-label="t('onboarding.style.color')">
                    <button v-for="swatch in COLORS" :key="swatch" type="button" role="radio" class="onb-swatch" :aria-checked="form.color.toLowerCase() === swatch.toLowerCase()" :aria-label="swatch" :style="{ background: swatch }" @click="form.color = swatch">
                      <span v-if="form.color.toLowerCase() === swatch.toLowerCase()" aria-hidden="true">✓</span>
                    </button>
                    <label class="field"><span class="sr-only">{{ t('onboarding.style.customColor') }}</span><input class="h-11 w-14 rounded-xl border-0 bg-transparent" type="color" :value="form.color" :aria-label="t('onboarding.style.customColor')" @input="form.color = ($event.target as HTMLInputElement).value" /></label>
                  </div>
                </div>
                <div class="grid gap-2">
                  <span class="field">{{ t('onboarding.style.background') }}</span>
                  <div class="onb-seg" role="radiogroup" :aria-label="t('onboarding.style.background')">
                    <button v-for="mode in THEME_MODES" :key="mode" type="button" role="radio" :aria-checked="form.mode === mode" @click="form.mode = mode">{{ t(`onboarding.style.${mode}`) }}</button>
                  </div>
                  <p class="hint">{{ t('onboarding.style.backgroundHelp') }}</p>
                </div>
              </template>

              <template v-else-if="step === 5">
                <h2 class="text-2xl font-extrabold">{{ site?.category === 'servicios' ? t('onboarding.product.serviceTitle') : t('onboarding.product.title') }}</h2>
                <label class="field">{{ t('onboarding.product.name') }}<input v-model="form.productName" class="input" maxlength="120" :placeholder="t('onboarding.product.namePh')" @keydown.enter.prevent="wizard.addProduct()" /></label>
                <label class="field">{{ t('onboarding.product.price') }}<input v-model="form.productPrice" class="input" inputmode="decimal" maxlength="14" :placeholder="t('onboarding.product.pricePh')" @keydown.enter.prevent="wizard.addProduct()" /></label>
                <div><button class="btn" type="button" :disabled="!canAddProduct" @click="wizard.addProduct()">{{ t('onboarding.product.add') }}</button></div>
                <ul v-if="products.length" class="grid gap-2 p-0 m-0 list-none" :aria-label="t('onboarding.product.added')" aria-live="polite">
                  <li v-for="item in products" :key="item.id" class="onb-item"><span aria-hidden="true">✓</span><strong class="flex-1 min-w-0">{{ item.name }}</strong><span>{{ item.price }}</span></li>
                </ul>
                <p class="hint">{{ products.length === 0 ? t('onboarding.product.hint0') : t('onboarding.product.hint1') }}</p>
              </template>

              <template v-else-if="step === 6">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.contact.title') }}</h2>
                <label class="field">{{ t('onboarding.contact.whatsapp') }}<input v-model="form.whatsapp" class="input" type="tel" inputmode="tel" maxlength="24" autocomplete="tel" placeholder="+56 9 1234 5678" /><span class="hint">{{ t('onboarding.contact.whatsappHelp') }}</span></label>
                <div class="grid gap-2">
                  <span class="field">{{ t('onboarding.contact.how') }}</span>
                  <label class="onb-choice" :class="{ on: form.pickup }"><input v-model="form.pickup" class="sr-only" type="checkbox" /><span class="grid gap-1"><strong>{{ t('onboarding.contact.pickup') }}</strong><span class="hint">{{ t('onboarding.contact.pickupHint') }}</span></span><span v-if="form.pickup" class="onb-tick" aria-hidden="true">✓</span></label>
                  <label class="onb-choice" :class="{ on: form.delivery }"><input v-model="form.delivery" class="sr-only" type="checkbox" /><span class="grid gap-1"><strong>{{ t('onboarding.contact.delivery') }}</strong><span class="hint">{{ t('onboarding.contact.deliveryHint') }}</span></span><span v-if="form.delivery" class="onb-tick" aria-hidden="true">✓</span></label>
                  <p v-if="form.pickup || form.delivery" class="hint">{{ t('onboarding.contact.mapLater') }}</p>
                </div>
              </template>

              <template v-else-if="step === 7">
                <h2 class="text-2xl font-extrabold">{{ t('onboarding.publish.title') }}</h2>
                <ul class="grid gap-2 p-0 m-0 list-none">
                  <li class="onb-item"><strong class="flex-1">{{ t('onboarding.publish.site') }}</strong><span>{{ site?.name }}</span></li>
                  <li class="onb-item"><strong class="flex-1">{{ t('onboarding.publish.design') }}</strong><span>{{ design }}</span></li>
                  <li class="onb-item"><strong class="flex-1">{{ t('onboarding.publish.products') }}</strong><span>{{ products.length }}</span></li>
                </ul>
                <p class="hint">{{ t('onboarding.publish.hint') }}</p>
              </template>

              <template v-else>
                <h1 class="text-3xl font-extrabold">{{ t('onboarding.done.title') }}</h1>
                <p>{{ t('onboarding.done.link') }}</p>
                <p class="onb-item"><strong class="break-all">{{ site?.url.replace(/^https?:\/\//, '') }}</strong></p>
                <div class="flex flex-wrap gap-3">
                  <a v-if="site" class="btn btn-quiet" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('onboarding.done.open') }} ↗</a>
                  <button class="btn btn-quiet" type="button" @click="copy">{{ copied ? t('onboarding.done.copied') : t('onboarding.done.copy') }}</button>
                </div>
                <div class="grid gap-2 pt-4" style="border-top: 1px solid var(--line)">
                  <strong>{{ t('onboarding.done.nextTitle') }}</strong>
                  <ul class="grid gap-2 p-0 m-0 list-none"><li class="onb-item">{{ t('onboarding.done.nextProducts') }}</li><li class="onb-item">{{ t('onboarding.done.nextPayments') }}</li><li class="onb-item">{{ t('onboarding.done.nextPlaces') }}</li></ul>
                </div>
                <p class="onb-later">{{ t('onboarding.done.toPanelHint') }}</p>
              </template>

              <p v-if="step >= 1 && step <= 7" class="onb-later"><span aria-hidden="true">✎</span> {{ t(`onboarding.later.${key as 'kind'}`) }}</p>
              <p v-if="error" class="alert" role="alert">{{ error }}</p>
              <div class="flex justify-between gap-3 onb-nav">
                <button class="btn btn-quiet" type="button" :disabled="!canBack" :class="{ invisible: step <= 1 }" @click="wizard.back()">{{ t('common.back') }}</button>
                <button class="btn" type="submit" :disabled="!canNext && step !== LAST_STEP">{{ step === 0 ? t('onboarding.welcome.start') : step === 7 ? (busy ? t('onboarding.publish.publishing') : t('onboarding.publish.publish')) : step === LAST_STEP ? t('onboarding.done.toPanel') : t('common.next') }}</button>
              </div>
            </fieldset>
          </form>
        </Transition>
      </div>

      <aside v-if="showPreview && selectedTpl" class="flex-[1_1_320px] min-w-0 grid gap-2 onb-aside" :aria-label="t('onboarding.template.livePreview')">
        <p class="hint">{{ t('onboarding.template.livePreview') }}</p>
        <TemplateThumb :template-id="selectedTpl.id" :title="label(selectedTpl.name)" :look="look(selectedTpl)" :height="380" :brand="form.color" />
      </aside>
    </div>

    <TemplatePreview v-if="big" :name="label(big.name)" :template-id="big.id" :brand="form.color" :site-name="form.name || '…'" :look="look(big)" :can-apply="!bigIsStore || wantsStore" :confirming="false" :busy="false" :example-url="previewUrl(big.id)" @close="big = null" @ask="useBig" @cancel="big = null" @confirm="useBig" />
  </section>
</template>
