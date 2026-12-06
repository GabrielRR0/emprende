<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { formatMoney, type CurrencyCode, type Locale, type StoreLocation } from '@app/shared';
import { createStoreApi, type StoreApiError } from '../api';
import { cartFor } from '../cart-store';
import { lineKey, toOrderLines } from '../cart';
import { errorText, tr } from '../i18n';
import { mediaUrl } from '../media';
import { MapKitPicker, storeMapConfig, storePickerLabels } from '../map-kit';
import Turnstile from './Turnstile.vue';
import { useDeliveryQuote } from './useDeliveryQuote';
import { useStore } from '@nanostores/vue';

const props = defineProps<{
  slug: string;
  locale: Locale;
  currency: CurrencyCode;
  locations: StoreLocation[];
  /** El sitio tiene al menos una zona de entrega activa. */
  canDeliver: boolean;
  mediaBaseUrl: string | null;
  turnstileSiteKey: string | null;
  /** Donde abrir el mapa de entrega (centro de la primera zona); null = punto por defecto. */
  mapCenter?: { lat: number; lng: number } | null;
  /** Ruta de la pagina del pedido: `${orderPath}/<token>`. */
  orderPath: string;
}>();

const api = createStoreApi();
const cart = cartFor(props.slug);
const lines = useStore(cart.$lines);
const subtotal = useStore(cart.$subtotal);

const name = ref('');
const phone = ref('');
const email = ref('');
const note = ref('');
const fulfillment = ref<'PICKUP' | 'DELIVERY'>(props.locations.length > 0 || !props.canDeliver ? 'PICKUP' : 'DELIVERY');
const locationId = ref(props.locations[0]?.id ?? '');
const address = ref('');
const delivery = useDeliveryQuote((p, signal) => api.quote(p, signal), props.locale);
const { point, quote } = delivery;
const mapConfig = computed(() => storeMapConfig(props.locale, props.mapCenter ?? null));
const mapLabels = computed(() => storePickerLabels(props.locale));
/** El selector esta buscando una direccion: no se envia hasta que termine. */
const pickerBusy = ref(false);
const mapPoint = computed(() => point.value);
const submitting = ref(false);
const error = ref('');
const token = ref('');
const created = ref<{ token: string; number: number } | null>(null);
const turnstile = ref<InstanceType<typeof Turnstile> | null>(null);

const money = (n: number) => formatMoney(n, props.currency, props.locale);
const fee = computed(() => (fulfillment.value === 'DELIVERY' && quote.value?.covered ? (quote.value.fee ?? 0) : 0));
const total = computed(() => (subtotal.value === null ? null : subtotal.value + fee.value));
const needsPlace = computed(() => (fulfillment.value === 'PICKUP' ? !locationId.value : !quote.value?.covered || address.value.trim().length < 5));
const canSend = computed(() => lines.value.length > 0 && name.value.trim().length >= 2 && phone.value.trim().length >= 7 && !needsPlace.value && !submitting.value && !delivery.pending.value && !pickerBusy.value && (!props.turnstileSiteKey || !!token.value));

/** El punto elegido en el mapa (o null si lo quito): se cotiza el envio de ese punto. */
function onPoint(value: { lat: number | null; lng: number | null }) {
  void delivery.setPoint(value.lat !== null && value.lng !== null ? { lat: value.lat, lng: value.lng } : null);
}

async function submit() {
  // El candado va ANTES de cualquier espera: un doble clic no manda dos pedidos.
  if (submitting.value || !canSend.value) return;
  submitting.value = true;
  error.value = '';
  try {
    const result = await api.createOrder(
      {
        locale: props.locale,
        customer: { name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim() || null },
        lines: toOrderLines(lines.value),
        fulfillment: fulfillment.value,
        locationId: fulfillment.value === 'PICKUP' ? locationId.value : null,
        delivery: fulfillment.value === 'DELIVERY' && point.value ? { ...point.value, address: address.value.trim() } : null,
        note: note.value.trim() || null,
      },
      token.value || undefined,
    );
    created.value = { token: result.token, number: result.number };
    cart.clear();
  } catch (e) {
    error.value = errorText(props.locale, e as StoreApiError);
    turnstile.value?.reset();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="sk-cart">
    <div v-if="created" role="status" class="sk-done">
      <h2>{{ tr(locale, 'checkout.sent') }} · {{ tr(locale, 'order.number', { number: created.number }) }}</h2>
      <p>{{ tr(locale, 'checkout.sentHelp') }}</p>
      <a class="sk-button" :href="`${orderPath}/${created.token}`">{{ tr(locale, 'checkout.track') }}</a>
    </div>
    <template v-else>
      <h2>{{ tr(locale, 'cart.title') }}</h2>
      <p v-if="lines.length === 0" class="sk-empty">{{ tr(locale, 'cart.empty') }}</p>
      <ul v-else class="sk-lines">
        <li v-for="l in lines" :key="lineKey(l)">
          <img v-if="mediaUrl(mediaBaseUrl, l.image, 'thumb')" :src="mediaUrl(mediaBaseUrl, l.image, 'thumb')!" :alt="l.name" width="60" height="40" />
          <span class="sk-name">{{ l.name }}<small v-if="l.variantName"> · {{ l.variantName }}</small></span>
          <input type="number" min="1" max="99" :value="l.quantity" :aria-label="tr(locale, 'cart.quantity')" :disabled="submitting" @change="cart.setQuantity(lineKey(l), Number(($event.target as HTMLInputElement).value))" />
          <span>{{ l.unitPrice === null ? tr(locale, 'cart.consult') : money(l.unitPrice * l.quantity) }}</span>
          <button type="button" class="sk-link" :disabled="submitting" @click="cart.remove(lineKey(l))">{{ tr(locale, 'cart.remove') }}</button>
        </li>
      </ul>

      <form v-if="lines.length" class="sk-checkout" @submit.prevent="submit">
        <fieldset :disabled="submitting">
          <legend>{{ tr(locale, 'checkout.title') }}</legend>
          <label>{{ tr(locale, 'checkout.name') }}<input v-model="name" required minlength="2" maxlength="80" autocomplete="name" /></label>
          <label>{{ tr(locale, 'checkout.phone') }}<input v-model="phone" required type="tel" maxlength="20" autocomplete="tel" /></label>
          <label>{{ tr(locale, 'checkout.email') }}<input v-model="email" type="email" maxlength="160" autocomplete="email" /></label>
          <div v-if="locations.length > 0 && canDeliver" class="sk-choice">
            <label><input v-model="fulfillment" type="radio" value="PICKUP" /> {{ tr(locale, 'checkout.pickup') }}</label>
            <label><input v-model="fulfillment" type="radio" value="DELIVERY" /> {{ tr(locale, 'checkout.delivery') }}</label>
          </div>
          <label v-if="fulfillment === 'PICKUP'">{{ tr(locale, 'checkout.location') }}
            <select v-model="locationId" required><option v-for="p in locations" :key="p.id" :value="p.id">{{ props.locale === 'en' && p.name.en ? p.name.en : p.name.es }} — {{ p.address }}</option></select>
          </label>
          <template v-else>
            <MapKitPicker :model-value="mapPoint" :config="mapConfig" :labels="mapLabels" :disabled="submitting" @update:model-value="onPoint" @update:busy="(value: boolean) => (pickerBusy = value)" />
            <p v-if="delivery.pending.value" role="status">{{ tr(locale, 'checkout.quoting') }}</p>
            <p v-if="delivery.error.value" role="alert" class="sk-error">{{ delivery.error.value }}</p>
            <p v-else-if="quote" :class="quote.covered ? 'sk-ok' : 'sk-error'">{{ quote.covered ? `${tr(locale, 'checkout.covered')} · ${money(quote.fee ?? 0)}` : tr(locale, 'checkout.notCovered') }}</p>
            <label>{{ tr(locale, 'checkout.address') }}<input v-model="address" required minlength="5" maxlength="200" autocomplete="street-address" /></label>
          </template>
          <label>{{ tr(locale, 'checkout.note') }}<textarea v-model="note" maxlength="500" rows="2"></textarea></label>
        </fieldset>
        <dl class="sk-totals">
          <dt>{{ tr(locale, 'cart.subtotal') }}</dt><dd>{{ subtotal === null ? tr(locale, 'cart.consult') : money(subtotal) }}</dd>
          <template v-if="fulfillment === 'DELIVERY'"><dt>{{ tr(locale, 'cart.delivery') }}</dt><dd>{{ money(fee) }}</dd></template>
          <dt>{{ tr(locale, 'cart.total') }}</dt><dd>{{ total === null ? '—' : money(total) }}</dd>
        </dl>
        <Turnstile ref="turnstile" :site-key="turnstileSiteKey" @token="token = $event" />
        <p v-if="error" role="alert" class="sk-error">{{ error }}</p>
        <button type="submit" class="sk-button" :disabled="!canSend">{{ submitting ? tr(locale, 'checkout.submitting') : tr(locale, 'checkout.submit') }}</button>
      </form>
    </template>
  </section>
</template>
