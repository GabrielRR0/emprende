<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { CATALOG_LIMITS, CURRENCIES, formatMoney, isCurrency, type CurrencyCode } from '@app/shared';
import { toMinorUnits } from '@/lib/money';
import LocalizedField from '@/ui/LocalizedField.vue';
import { useProductForm } from '../composables/useProductForm';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const siteId = String(route.params.siteId);
const itemId = typeof route.params.itemId === 'string' ? route.params.itemId : null;
const data = useProductForm(siteId, itemId);
const { form, categories, images, loading, saving, uploading, error, problems } = data;

const advanced = ref(false);
const newCategory = ref('');
const savedNote = ref(false);
const english = computed(() => data.site.value?.locales.includes('en') ?? false);
const currency = computed<CurrencyCode>(() => (data.site.value && isCurrency(data.site.value.currency) ? data.site.value.currency : 'CLP'));
const lang = () => (locale.value === 'en' ? 'en' : 'es');
const busy = computed(() => saving.value || uploading.value || loading.value);
const hasProblem = (key: 'name' | 'price' | 'compareAtPrice' | 'stock') => problems.value.includes(key);
const categoryLabel = (c: { name: { es: string; en?: string } }) => (locale.value === 'en' && c.name.en ? c.name.en : c.name.es);

const preview = computed(() => {
  const amount = form.consult ? null : toMinorUnits(form.price, currency.value);
  const cat = categories.value.find((c) => c.id === form.categoryId);
  return {
    image: form.images[0] ? images[form.images[0]] : undefined,
    category: cat ? categoryLabel(cat) : t(form.kind === 'SERVICE' ? 'products.service' : 'products.product'),
    name: form.name.es.trim() || t(form.kind === 'SERVICE' ? 'products.namePlaceholderService' : 'products.namePlaceholder'),
    description: form.description.es.trim() || t('products.descriptionPreview'),
    price: form.consult ? t('products.consult') : amount === null ? t('products.noPrice') : formatMoney(amount, currency.value, lang()),
  };
});

async function submit(another: boolean) {
  const item = await data.save();
  if (!item) return;
  if (another && !itemId) {
    data.reset();
    savedNote.value = true;
    window.scrollTo({ top: 0 });
    return;
  }
  await router.push({ name: 'products', params: { siteId } });
}
async function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  for (const file of files) await data.upload(file);
}
async function createCategory() {
  if (await data.addCategory({ es: newCategory.value })) newCategory.value = '';
}
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <RouterLink :to="{ name: 'products', params: { siteId } }" class="hint">← {{ t('products.title') }}</RouterLink>
      <h2 class="text-xl font-bold">{{ t(itemId ? 'products.editTitle' : 'products.newTitle') }}</h2>
      <p class="hint">{{ t('products.formHelp') }}</p>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }} <button v-if="loading || !data.site.value" class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="savedNote" class="alert !bg-[var(--okb)] !text-[var(--ok)]" role="status">{{ t('products.savedAnother') }}</p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>

    <div v-else-if="data.site.value" class="flex flex-wrap gap-5 items-start">
      <form class="card grid gap-5 flex-1 basis-[440px] min-w-0" @submit.prevent="submit(false)">
        <fieldset class="grid gap-5 border-0 p-0 m-0" :disabled="busy">
          <div class="grid gap-2">
            <span class="field">{{ t('products.whatKind') }}</span>
            <div class="seg" role="radiogroup" :aria-label="t('products.whatKind')">
              <button type="button" class="seg-btn" role="radio" :aria-checked="form.kind === 'PRODUCT'" :aria-pressed="form.kind === 'PRODUCT'" @click="form.kind = 'PRODUCT'">{{ t('products.product') }}</button>
              <button type="button" class="seg-btn" role="radio" :aria-checked="form.kind === 'SERVICE'" :aria-pressed="form.kind === 'SERVICE'" @click="form.kind = 'SERVICE'">{{ t('products.service') }}</button>
            </div>
            <span class="hint">{{ t(form.kind === 'SERVICE' ? 'products.kindServiceHint' : 'products.kindProductHint') }}</span>
          </div>

          <div class="grid gap-1">
            <LocalizedField v-model="form.name" :label="t('products.name')" :english="english" :maxlength="CATALOG_LIMITS.nameMax" required />
            <span v-if="hasProblem('name')" class="alert" role="alert">{{ t('products.nameRequired') }}</span>
          </div>

          <div class="grid gap-2">
            <span class="field">{{ t('products.photos') }} <span class="hint">· {{ t('products.photosHelp', { max: CATALOG_LIMITS.imagesPerItem }) }}</span></span>
            <div class="flex flex-wrap gap-3">
              <div v-for="(id, index) in form.images" :key="id" class="relative grid gap-1">
                <img :src="images[id]" alt="" class="h-24 w-24 rounded-2xl object-cover" style="background: var(--fill2)" />
                <span v-if="index === 0" class="chip chip-accent absolute left-1 top-1 !min-h-5 !px-2">{{ t('products.main') }}</span>
                <div class="flex gap-1">
                  <button v-if="index > 0" type="button" class="btn btn-quiet !min-h-8 !px-2 text-xs" @click="data.makeMain(id)">{{ t('products.makeMain') }}</button>
                  <button type="button" class="btn btn-quiet !min-h-8 !px-2 text-xs" @click="data.removeImage(id)">{{ t('common.remove') }}</button>
                </div>
              </div>
              <label v-if="form.images.length < CATALOG_LIMITS.imagesPerItem" class="h-24 w-24 rounded-2xl grid place-items-center text-center cursor-pointer text-xs" style="border: 1.5px dashed var(--bd); background: var(--soft); color: var(--mut)" :aria-busy="uploading">
                <span><span class="block text-2xl" aria-hidden="true">+</span>{{ uploading ? t('common.loading') : t('products.addPhoto') }}</span>
                <input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple :disabled="uploading" @change="pick" />
              </label>
            </div>
          </div>

          <div class="grid gap-2">
            <label class="field" for="price">{{ t('products.price') }} ({{ CURRENCIES[currency].symbol }} {{ currency }})</label>
            <div class="flex flex-wrap items-center gap-4">
              <input id="price" v-model="form.price" class="input !w-48" inputmode="decimal" :disabled="form.consult" :placeholder="currency === 'CLP' ? '12990' : '12,50'" />
              <label class="flex items-center gap-2 text-sm cursor-pointer"><input v-model="form.consult" type="checkbox" /> {{ t('products.consultCheck') }}</label>
            </div>
            <span v-if="hasProblem('price')" class="alert" role="alert">{{ t(currency === 'CLP' ? 'products.priceInvalidWhole' : 'products.priceInvalid') }}</span>
          </div>

          <label class="field">{{ t('products.description') }} ({{ t('common.optional') }})
            <textarea v-model="form.description.es" class="input" rows="3" :maxlength="CATALOG_LIMITS.descriptionMax" :placeholder="t('products.descriptionHint')"></textarea>
          </label>
          <label v-if="english" class="field">{{ t('products.description') }} (EN)
            <textarea :value="form.description.en ?? ''" class="input" rows="3" :maxlength="CATALOG_LIMITS.descriptionMax" @input="form.description = { ...form.description, en: ($event.target as HTMLTextAreaElement).value }"></textarea>
          </label>

          <div class="grid gap-2">
            <span class="field">{{ t('products.category') }} ({{ t('common.optional') }})</span>
            <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t('products.category')">
              <button v-for="c in categories" :key="c.id" type="button" class="chip !min-h-9 !px-4 cursor-pointer" :class="{ 'chip-accent': form.categoryId === c.id }" role="radio" :aria-checked="form.categoryId === c.id" @click="form.categoryId = form.categoryId === c.id ? '' : c.id">{{ categoryLabel(c) }}</button>
            </div>
            <div class="flex gap-2 flex-wrap">
              <input v-model="newCategory" class="input !w-56" :maxlength="CATALOG_LIMITS.categoryNameMax" :placeholder="t('products.newCategory')" :aria-label="t('products.newCategory')" @keydown.enter.prevent="createCategory" />
              <button type="button" class="btn btn-quiet" :disabled="data.addingCategory.value || !newCategory.trim()" @click="createCategory">+ {{ t('products.addCategory') }}</button>
            </div>
          </div>

          <label class="flex items-center justify-between gap-4 p-4 rounded-2xl cursor-pointer" :style="{ background: form.featured ? 'var(--acc-soft)' : 'var(--fill)' }">
            <span class="grid gap-1"><strong>★ {{ t('products.featureTitle') }}</strong><span class="hint">{{ t('products.featureHelp') }}</span></span>
            <input v-model="form.featured" type="checkbox" role="switch" class="h-6 w-11 cursor-pointer" :aria-label="t('products.featureTitle')" />
          </label>

          <div class="grid gap-3">
            <button type="button" class="btn btn-quiet self-start" :aria-expanded="advanced" @click="advanced = !advanced">{{ advanced ? '▾' : '▸' }} {{ t('products.advanced') }}</button>
            <div v-if="advanced" class="grid gap-4 sm:grid-cols-2">
              <label class="field">{{ t('products.comparePrice') }}
                <input v-model="form.compareAtPrice" class="input" inputmode="decimal" />
                <span class="hint">{{ t('products.comparePriceHelp') }}</span>
                <span v-if="hasProblem('compareAtPrice')" class="alert" role="alert">{{ t('products.priceInvalid') }}</span>
              </label>
              <label v-if="form.kind === 'PRODUCT'" class="field">{{ t('products.stock') }}
                <input v-model="form.stock" class="input" inputmode="numeric" :placeholder="t('products.stockHint')" />
                <span v-if="hasProblem('stock')" class="alert" role="alert">{{ t('products.stockInvalid') }}</span>
              </label>
            </div>
          </div>

          <div class="flex flex-wrap gap-3">
            <button class="btn" type="submit" :disabled="busy">{{ t(itemId ? 'products.saveChanges' : 'products.save') }}</button>
            <button v-if="!itemId" class="btn btn-quiet" type="button" :disabled="busy" @click="submit(true)">{{ t('products.saveAnother') }}</button>
            <RouterLink class="btn btn-quiet" :to="{ name: 'products', params: { siteId } }">{{ t('common.cancel') }}</RouterLink>
          </div>
        </fieldset>
      </form>

      <aside class="grid gap-3 flex-1 basis-[300px] max-w-[400px] lg:sticky lg:top-5" :aria-label="t('products.previewTitle')">
        <strong class="text-sm">{{ t('products.previewTitle') }}</strong>
        <div class="card grid gap-3 !p-3">
          <div class="relative h-44 rounded-2xl overflow-hidden grid place-items-center" style="background: var(--fill2); color: var(--mut)">
            <img v-if="preview.image" :src="preview.image" alt="" class="h-full w-full object-cover" />
            <span v-else aria-hidden="true" class="text-3xl">{{ form.kind === 'SERVICE' ? '✂' : '▣' }}</span>
            <span v-if="form.featured" class="chip chip-accent absolute left-2 top-2">★ {{ t('products.featured') }}</span>
          </div>
          <div class="grid gap-1 px-1 pb-1">
            <span class="hint font-semibold">{{ preview.category }}</span>
            <strong class="text-lg leading-tight">{{ preview.name }}</strong>
            <span class="hint">{{ preview.description }}</span>
            <strong>{{ preview.price }}</strong>
          </div>
        </div>
        <p class="hint">{{ t(form.featured ? 'products.previewFeatured' : 'products.previewNotFeatured') }}</p>
      </aside>
    </div>
  </section>
</template>
