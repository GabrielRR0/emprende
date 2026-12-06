<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { CATALOG_LIMITS, formatMoney, isCurrency, type CurrencyCode } from '@app/shared';
import { useCatalog } from '../composables/useCatalog';
import type { CatalogItem } from '../services/catalog.service';

/** En el editor de la pagina: los productos del emprendedor para elegir cuales salen como destacados (o quitarlos). */
const props = defineProps<{ siteId: string }>();
const { t, locale } = useI18n();
const data = useCatalog(props.siteId);
const { items, featuredCount, images, loading, loadingMore, busy, error, nextCursor } = data;

const max = CATALOG_LIMITS.featuredMax;
const currency = computed<CurrencyCode>(() => (data.site.value && isCurrency(data.site.value.currency) ? data.site.value.currency : 'CLP'));
const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));
const label = (text: { es: string; en?: string }) => (lang.value === 'en' && text.en ? text.en : text.es);
const price = (item: CatalogItem) => (item.price === null ? t('products.consult') : formatMoney(item.price, currency.value, lang.value));
const thumb = (item: CatalogItem) => (item.images[0] ? images[item.images[0]] : undefined);
/** Con el tope de destacados lleno, los que no lo son no se pueden sumar (se puede quitar uno para dar lugar). */
const blocked = (item: CatalogItem) => !item.featured && featuredCount.value >= max;
// Solo en sitios de productos: las otras plantillas no muestran los destacados del catalogo.
const applies = computed(() => data.site.value?.category === 'productos');
</script>

<template>
  <section v-if="loading || applies" class="grid gap-3 p-3 rounded-2xl" style="background: var(--fill)" :aria-label="t('featuredPicker.title')">
    <header class="flex items-center justify-between gap-2 flex-wrap">
      <strong class="text-sm">{{ t('featuredPicker.title') }} <span class="hint">({{ featuredCount }} / {{ max }})</span></strong>
      <RouterLink class="btn btn-quiet !min-h-9" :to="{ name: 'product-new', params: { siteId } }">+ {{ t('products.add') }}</RouterLink>
    </header>
    <p class="hint">{{ t('featuredPicker.help') }}</p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load">{{ t('common.retry') }}</button></p>
    <p v-else-if="!loading && items.length === 0" class="hint">{{ t('featuredPicker.empty') }}</p>
    <ul v-if="items.length > 0" class="grid gap-2 list-none p-0 m-0">
      <li v-for="item in items" :key="item.id">
        <label class="flex items-center gap-3 p-2 rounded-xl cursor-pointer" :style="{ background: item.featured ? 'var(--acc-soft)' : 'transparent', opacity: blocked(item) ? 0.55 : 1 }">
          <input type="checkbox" class="h-5 w-5 shrink-0" :checked="item.featured" :disabled="busy.includes(item.id) || blocked(item)" :aria-label="label(item.name)" @change="data.toggleFeatured(item)" />
          <img v-if="thumb(item)" :src="thumb(item)" alt="" class="h-10 w-10 rounded-lg object-cover shrink-0" />
          <span v-else class="h-10 w-10 rounded-lg shrink-0" style="background: var(--fill)" aria-hidden="true"></span>
          <span class="grid min-w-0 flex-1"><strong class="text-sm truncate">{{ label(item.name) }}</strong><span class="hint">{{ price(item) }}<template v-if="!item.visible"> · {{ t('products.hidden') }}</template></span></span>
          <span v-if="item.featured" class="chip chip-accent">★ {{ t('products.featured') }}</span>
        </label>
      </li>
    </ul>
    <p v-if="featuredCount >= max" class="hint">{{ t('featuredPicker.full', { max }) }}</p>
    <button v-if="nextCursor" class="btn btn-quiet justify-self-start" type="button" :disabled="loadingMore" @click="data.more">{{ loadingMore ? t('common.loading') : t('products.more') }}</button>
  </section>
</template>
