<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { formatMoney, type CurrencyCode, type Locale, type StoreItemDetail, type StoreItemSummary } from '@app/shared';
import { cartFor } from '../cart-store';
import { mediaUrl } from '../media';
import { tr } from '../i18n';

const props = defineProps<{
  slug: string;
  item: StoreItemSummary | StoreItemDetail;
  locale: Locale;
  currency: CurrencyCode;
  mediaBaseUrl: string | null;
}>();

const variants = computed(() => ('variants' in props.item ? props.item.variants : []));
const variantId = ref<string>('');
const added = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
const cart = cartFor(props.slug);

const variant = computed(() => variants.value.find((v) => v.id === variantId.value) ?? null);
const price = computed(() => variant.value?.price ?? props.item.price);
const available = computed(() => (variants.value.length > 0 ? (variant.value ? variant.value.available : variants.value.some((v) => v.available)) : props.item.available));
const needsChoice = computed(() => variants.value.length > 0 && !variant.value);
const label = (t: { es: string; en?: string }) => (props.locale === 'en' && t.en ? t.en : t.es);

function add() {
  if (!available.value || needsChoice.value) return;
  cart.add({
    itemId: props.item.id,
    variantId: variant.value?.id ?? null,
    slug: props.item.slug,
    name: label(props.item.name),
    variantName: variant.value ? label(variant.value.name) : null,
    unitPrice: price.value,
    image: props.item.image,
    quantity: 1,
  });
  added.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (added.value = false), 1500);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="sk-add">
    <select v-if="variants.length" v-model="variantId" :aria-label="tr(locale, 'cart.chooseOption')">
      <option value="" disabled>{{ tr(locale, 'cart.chooseOption') }}</option>
      <option v-for="v in variants" :key="v.id" :value="v.id" :disabled="!v.available">{{ label(v.name) }}</option>
    </select>
    <p class="sk-price">{{ price === null ? tr(locale, 'cart.consult') : formatMoney(price, currency, locale) }}</p>
    <button type="button" class="sk-button" :disabled="!available || price === null || needsChoice" @click="add">
      {{ !available ? tr(locale, 'item.unavailable') : added ? tr(locale, 'cart.added') : tr(locale, 'cart.add') }}
    </button>
  </div>
</template>
