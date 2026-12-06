<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute } from 'vue-router';
import { CATALOG_LIMITS, formatMoney, isCurrency, type CurrencyCode } from '@app/shared';
import { useCatalog, type CatalogFilter } from '../composables/useCatalog';
import type { CatalogItem } from '../services/catalog.service';

const { t, locale } = useI18n();
const route = useRoute();
const siteId = String(route.params.siteId);
const data = useCatalog(siteId);
const { items, visibleItems, total, limit, full, featuredCount, categories, images, filter, loading, loadingMore, busy, error, nextCursor } = data;

const currency = computed<CurrencyCode>(() => (data.site.value && isCurrency(data.site.value.currency) ? data.site.value.currency : 'CLP'));
const label = (text: { es: string; en?: string }) => (locale.value === 'en' && text.en ? text.en : text.es);
const categoryName = (item: CatalogItem) => {
  const found = categories.value.find((c) => c.id === item.categoryId);
  return found ? label(found.name) : '';
};
const price = (item: CatalogItem) => (item.price === null ? t('products.consult') : formatMoney(item.price, currency.value, locale.value === 'en' ? 'en' : 'es'));
const thumb = (item: CatalogItem) => (item.images[0] ? images[item.images[0]] : undefined);
const filters: { key: CatalogFilter; label: string }[] = [
  { key: 'all', label: 'products.filterAll' },
  { key: 'featured', label: 'products.filterFeatured' },
  { key: 'hidden', label: 'products.filterHidden' },
];
const usage = computed(() => (limit.value === null ? t('products.usageFree', { count: total.value }) : t('products.usage', { count: total.value, limit: limit.value, plan: data.site.value?.plan.name.es ?? '' })));
const percent = computed(() => (limit.value ? Math.min(100, Math.round((total.value / limit.value) * 100)) : 0));

async function remove(item: CatalogItem) {
  if (busy.value.includes(item.id) || !window.confirm(t('products.confirmRemove', { name: label(item.name) }))) return;
  await data.remove(item.id);
}
</script>

<template>
  <section class="grid gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div class="grid gap-1">
        <h2 class="text-xl font-bold">{{ t('products.title') }}</h2>
        <p class="hint">{{ t('products.help') }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <span class="btn btn-quiet" aria-disabled="true" :title="t('products.importSoon')" style="opacity: 0.6; cursor: not-allowed">⇪ {{ t('products.import') }} · {{ t('products.soon') }}</span>
        <RouterLink v-if="!full" class="btn" :to="{ name: 'product-new', params: { siteId } }">+ {{ t('products.add') }}</RouterLink>
        <span v-else class="btn" aria-disabled="true" style="opacity: 0.55; cursor: not-allowed">+ {{ t('products.add') }}</span>
      </div>
    </header>

    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>

    <template v-else-if="!error || items.length > 0">
      <div class="grid gap-3 sm:grid-cols-2">
        <div class="card grid gap-2">
          <strong class="text-sm">{{ usage }}</strong>
          <div v-if="limit !== null" class="h-2 rounded-full overflow-hidden" style="background: var(--fill2)" role="presentation"><div class="h-full rounded-full" :style="{ width: `${percent}%`, background: full ? 'var(--bad)' : 'var(--acc)' }"></div></div>
          <p v-if="full" class="hint">{{ t('products.full') }}</p>
        </div>
        <div class="card grid gap-1">
          <strong class="text-sm">★ {{ t('products.featuredCount', { count: featuredCount }) }}</strong>
          <p class="hint">{{ t('products.featuredHelp', { max: CATALOG_LIMITS.featuredMax }) }}</p>
        </div>
      </div>

      <div class="seg self-start" role="group" :aria-label="t('products.filter')">
        <button v-for="f in filters" :key="f.key" type="button" class="seg-btn !min-h-10 px-4" :aria-pressed="filter === f.key" @click="filter = f.key">{{ t(f.label) }}</button>
      </div>

      <div v-if="items.length === 0" class="card grid gap-3 justify-items-start">
        <strong>{{ t('products.emptyTitle') }}</strong>
        <p class="hint">{{ t('products.emptyHelp') }}</p>
        <RouterLink class="btn" :to="{ name: 'product-new', params: { siteId } }">+ {{ t('products.addFirst') }}</RouterLink>
      </div>
      <p v-else-if="visibleItems.length === 0" class="card hint">{{ t('products.noMatch') }}</p>
      <ul v-else class="grid gap-3 p-0 m-0 list-none">
        <li v-for="item in visibleItems" :key="item.id" class="card flex flex-wrap items-center gap-4" :style="{ opacity: item.visible ? 1 : 0.7 }">
          <img v-if="thumb(item)" :src="thumb(item)" alt="" class="h-16 w-16 rounded-xl object-cover flex-none" />
          <span v-else class="h-16 w-16 rounded-xl grid place-items-center flex-none text-xl" style="background: var(--fill2); color: var(--mut)" aria-hidden="true">{{ item.kind === 'SERVICE' ? '✂' : '▣' }}</span>
          <div class="grid gap-1 min-w-0 flex-1 basis-48">
            <div class="flex items-center gap-2 flex-wrap">
              <strong class="truncate">{{ label(item.name) }}</strong>
              <span class="chip">{{ t(item.kind === 'SERVICE' ? 'products.service' : 'products.product') }}</span>
              <span v-if="!item.visible" class="chip">{{ t('products.hidden') }}</span>
            </div>
            <span class="hint">{{ [categoryName(item), price(item)].filter(Boolean).join(' · ') }}</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <button class="btn !min-h-10" :class="item.featured ? '' : 'btn-quiet'" type="button" :aria-pressed="item.featured" :disabled="busy.includes(item.id)" @click="data.toggleFeatured(item)">{{ item.featured ? `★ ${t('products.featured')}` : `☆ ${t('products.feature')}` }}</button>
            <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy.includes(item.id)" @click="data.toggleVisible(item)">{{ item.visible ? t('products.hide') : t('products.show') }}</button>
            <RouterLink class="btn btn-quiet !min-h-10" :to="{ name: 'product-edit', params: { siteId, itemId: item.id } }">{{ t('common.edit') }}</RouterLink>
            <button class="btn btn-quiet !min-h-10" type="button" :disabled="busy.includes(item.id)" @click="remove(item)">{{ t('common.remove') }}</button>
          </div>
        </li>
      </ul>
      <button v-if="nextCursor" class="btn btn-quiet self-start" type="button" :disabled="loadingMore" @click="data.more()">{{ loadingMore ? t('common.loading') : t('products.more') }}</button>
    </template>
  </section>
</template>
