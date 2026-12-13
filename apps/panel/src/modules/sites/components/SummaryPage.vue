<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { sitesService, type Site } from '../services/sites.service';
import { useSiteSummary, type StepKey } from '../composables/useSiteSummary';
import { errorMessage } from '@/support/i18n';

/** Inicio del sitio: avance de la puesta en marcha, cifras clave y accesos rapidos. */
const { t } = useI18n();
const route = useRoute();
const siteId = computed(() => String(route.params.siteId));
const site = ref<Site | null>(null);
const siteError = ref('');
const published = computed(() => site.value?.status === 'PUBLISHED');
const { data, loading, error, steps, progress, nextStep, load } = useSiteSummary(siteId, published);
let siteSeq = 0;

async function loadAll() {
  const mine = ++siteSeq;
  siteError.value = '';
  try {
    const found = await sitesService.get(siteId.value);
    if (mine === siteSeq) site.value = found;
  } catch (e) {
    if (mine === siteSeq) siteError.value = errorMessage(e);
  }
  if (mine === siteSeq) await load();
}
onMounted(loadAll);
watch(siteId, loadAll);

const target: Record<StepKey, string> = { publish: 'template', product: 'product-new', payment: 'payments', place: 'locations' };
const circumference = 2 * Math.PI * 38;
const tiles = [
  { to: 'product-new', label: 'summary.addProduct', d: 'M12 5v14M5 12h14' },
  { to: 'orders', label: 'summary.seeOrders', d: 'M6 7h12l-1 12H7zM9 7a3 3 0 0 1 6 0' },
  { to: 'content', label: 'summary.editTexts', d: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4' },
  { to: 'locations', label: 'summary.setPlaces', d: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4' },
] as const;
const usage = computed(() => (data.value && data.value.productLimit ? Math.min(100, Math.round((data.value.products / data.value.productLimit) * 100)) : 0));
</script>

<template>
  <div class="grid gap-5">
    <p v-if="siteError || error" class="alert" role="alert">{{ siteError || error }} <button class="btn btn-quiet !py-1" type="button" @click="loadAll">{{ t('common.retry') }}</button></p>

    <section class="card sum-hero" :aria-busy="loading">
      <div class="sum-ring" role="img" :aria-label="t('summary.progressLabel', { n: progress })">
        <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
          <circle cx="44" cy="44" r="38" fill="none" stroke="var(--line)" stroke-width="8" />
          <circle cx="44" cy="44" r="38" fill="none" stroke="var(--acc)" stroke-width="8" stroke-linecap="round" :stroke-dasharray="circumference" :stroke-dashoffset="circumference * (1 - progress / 100)" transform="rotate(-90 44 44)" style="transition: stroke-dashoffset 0.6s var(--ease)" />
        </svg>
        <b>{{ progress }}%</b>
      </div>
      <div class="grid gap-1 flex-1 min-w-[220px]">
        <h2 class="text-xl">{{ progress === 100 ? t('summary.allDone') : t('summary.heroTitle') }}</h2>
        <p class="hint">{{ progress === 100 ? t('summary.allDoneHint') : t('summary.heroHint') }}</p>
      </div>
      <div class="flex gap-2 flex-wrap">
        <RouterLink v-if="nextStep" class="btn" :to="{ name: target[nextStep.key], params: { siteId } }">{{ t('summary.continue') }}</RouterLink>
        <a v-if="site && published && !site.suspended" class="btn btn-quiet" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('sites.open') }} ↗</a>
      </div>
    </section>

    <section class="sum-stats" :aria-label="t('summary.stats')">
      <article class="card grid gap-2">
        <span class="hint">{{ t('summary.pending') }}</span>
        <span class="sum-num">{{ data ? `${data.pendingOrders}${data.pendingMore ? '+' : ''}` : '–' }}</span>
        <RouterLink class="hint" :to="{ name: 'orders', params: { siteId } }">{{ t('summary.seeOrders') }} →</RouterLink>
      </article>
      <article class="card grid gap-2">
        <span class="hint">{{ t('summary.products') }}</span>
        <span class="sum-num">{{ data ? data.products : '–' }}<small v-if="data?.productLimit" class="hint"> / {{ data.productLimit }}</small></span>
        <div v-if="data?.productLimit" class="meter" role="presentation"><i :style="{ width: usage + '%' }" /></div>
      </article>
      <article class="card grid gap-2">
        <span class="hint">{{ t('summary.payments') }}</span>
        <span class="sum-num">{{ data ? data.paymentMethods : '–' }}</span>
        <RouterLink class="hint" :to="{ name: 'payments', params: { siteId } }">{{ t('summary.managePayments') }} →</RouterLink>
      </article>
    </section>

    <section class="sum-tiles" :aria-label="t('summary.quick')">
      <RouterLink v-for="tile in tiles" :key="tile.to" class="sum-tile" :to="{ name: tile.to, params: { siteId } }">
        <span class="sum-ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="tile.d" /></svg></span>
        {{ t(tile.label) }}
      </RouterLink>
    </section>

    <section class="card">
      <h2 class="text-lg mb-2">{{ t('summary.nextSteps') }}</h2>
      <div v-for="step in steps" :key="step.key" class="sum-todo">
        <span v-if="step.done" class="sum-tick" aria-hidden="true">✓</span>
        <span v-else class="sum-open" aria-hidden="true" />
        <span class="flex-1 min-w-[180px] font-semibold">{{ t(`summary.step.${step.key}`) }}</span>
        <span class="sr-only">{{ step.done ? t('summary.done') : t('summary.todo') }}</span>
        <RouterLink v-if="!step.done" class="btn btn-quiet !min-h-9" :to="{ name: target[step.key], params: { siteId } }">{{ t('summary.doIt') }}</RouterLink>
      </div>
    </section>
  </div>
</template>
