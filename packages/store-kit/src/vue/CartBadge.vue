<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useStore } from '@nanostores/vue';
import { formatMoney, type CurrencyCode, type Locale } from '@app/shared';
import { cartFor } from '../cart-store';
import { tr } from '../i18n';

const props = defineProps<{ slug: string; locale: Locale; currency: CurrencyCode; cartPath: string }>();
const cart = cartFor(props.slug);
// El carrito vive en el navegador: hasta montar se pinta vacio, igual que el HTML del servidor (si no, la hidratacion no coincide).
const ready = ref(false);
onMounted(() => (ready.value = true));
const stored = useStore(cart.$count);
const count = computed(() => (ready.value ? stored.value : 0));
const subtotal = useStore(cart.$subtotal);
const label = computed(() =>
  count.value === 0 ? tr(props.locale, 'cart.open') : tr(props.locale, 'cart.summary', { count: count.value, total: subtotal.value === null ? tr(props.locale, 'cart.consult') : formatMoney(subtotal.value, props.currency, props.locale) }),
);
</script>

<template>
  <a class="sk-bag" :href="cartPath" :aria-label="label" :title="label">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
    <span v-if="count > 0" class="sk-bag__count" aria-hidden="true">{{ count }}</span>
  </a>
</template>
