<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CurrencyCode, Locale, StoreCategory, StoreItemSummary } from '@app/shared';
import { createLatest, createStoreApi, type StoreApiError } from '../api';
import { errorText, tr } from '../i18n';
import { mediaUrl } from '../media';
import AddToCart from './AddToCart.vue';

const props = defineProps<{
  slug: string;
  locale: Locale;
  currency: CurrencyCode;
  categories: StoreCategory[];
  mediaBaseUrl: string | null;
  /** Ruta de la ficha de un producto: `${itemPath}/<slug>`. */
  itemPath: string;
}>();

const api = createStoreApi();
const latest = createLatest();
const items = ref<StoreItemSummary[]>([]);
const page = ref(1);
const pageCount = ref(1);
const category = ref('');
const search = ref('');
const loading = ref(true);
const error = ref('');
let debounce: ReturnType<typeof setTimeout> | undefined;
const label = (t: { es: string; en?: string }) => (props.locale === 'en' && t.en ? t.en : t.es);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const result = await latest.run((signal) => api.catalog({ page: page.value, category: category.value || undefined, q: search.value.trim() || undefined }, signal));
    if (result.stale) return;
    const data = result.value;
    pageCount.value = Math.max(1, data.pageCount);
    // Pagina fuera de rango (el catalogo se achico): se vuelve a la ultima que existe.
    if (data.items.length === 0 && data.pageCount > 0 && page.value > data.pageCount) {
      page.value = data.pageCount;
      return load();
    }
    items.value = data.items;
    loading.value = false;
  } catch (e) {
    error.value = errorText(props.locale, e as StoreApiError);
    loading.value = false;
  }
}

watch(category, () => { page.value = 1; load(); });
watch(search, () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => { page.value = 1; load(); }, 300);
});
const go = (n: number) => { page.value = Math.min(pageCount.value, Math.max(1, n)); load(); };
onMounted(load);
onBeforeUnmount(() => { clearTimeout(debounce); latest.cancel(); });
</script>

<template>
  <section class="sk-catalog" :aria-busy="loading">
    <div class="sk-filters">
      <input v-model="search" type="search" maxlength="60" :placeholder="tr(locale, 'catalog.search')" :aria-label="tr(locale, 'catalog.search')" />
      <select v-if="categories.length" v-model="category" :aria-label="tr(locale, 'catalog.all')">
        <option value="">{{ tr(locale, 'catalog.all') }}</option>
        <option v-for="c in categories" :key="c.id" :value="c.id">{{ label(c.name) }}</option>
      </select>
    </div>
    <p v-if="error" role="alert" class="sk-error">{{ error }} <button type="button" class="sk-link" @click="load">{{ tr(locale, 'catalog.retry') }}</button></p>
    <p v-else-if="!loading && items.length === 0" class="sk-empty">{{ tr(locale, 'catalog.empty') }}</p>
    <ul v-else class="sk-grid">
      <li v-for="item in items" :key="item.id" class="sk-card">
        <a :href="`${itemPath}/${item.slug}`">
          <img v-if="mediaUrl(mediaBaseUrl, item.image, 'medium')" :src="mediaUrl(mediaBaseUrl, item.image, 'medium')!" :alt="label(item.name)" width="400" height="300" loading="lazy" />
          <div v-else class="sk-noimage" role="img" :aria-label="label(item.name)"></div>
          <h3>{{ label(item.name) }}</h3>
        </a>
        <AddToCart :slug="slug" :item="item" :locale="locale" :currency="currency" :media-base-url="mediaBaseUrl" />
      </li>
    </ul>
    <nav v-if="pageCount > 1" class="sk-pager" aria-label="paginas">
      <button type="button" class="sk-button" :disabled="loading || page <= 1" @click="go(page - 1)">{{ tr(locale, 'catalog.prev') }}</button>
      <span>{{ tr(locale, 'catalog.page', { page, count: pageCount }) }}</span>
      <button type="button" class="sk-button" :disabled="loading || page >= pageCount" @click="go(page + 1)">{{ tr(locale, 'catalog.next') }}</button>
    </nav>
  </section>
</template>
