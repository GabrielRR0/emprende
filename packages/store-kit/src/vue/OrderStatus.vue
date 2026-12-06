<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { formatMoney, type CurrencyCode, type Locale, type StoreOrderView } from '@app/shared';
import { createLatest, createStoreApi, StoreApiError } from '../api';
import { errorText, tr } from '../i18n';
import Turnstile from './Turnstile.vue';

const props = defineProps<{ token: string; locale: Locale; currency: CurrencyCode; turnstileSiteKey: string | null }>();

const api = createStoreApi();
const latest = createLatest();
const order = ref<StoreOrderView | null>(null);
const missing = ref(false);
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const methodId = ref('');
const reference = ref('');
const amount = ref(0);
const paidOn = ref(new Date().toISOString().slice(0, 10));
const file = ref<File | null>(null);
const turnstileToken = ref('');
const turnstile = ref<InstanceType<typeof Turnstile> | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
const money = (n: number) => formatMoney(n, props.currency, props.locale);
const open = computed(() => !!order.value && ['PENDING', 'ACCEPTED', 'PAID', 'IN_DELIVERY'].includes(order.value.status));
const pendingReview = computed(() => order.value?.payments.some((p) => p.status === 'SUBMITTED') ?? false);
const canSend = computed(() => !busy.value && !!methodId.value && reference.value.trim().length >= 3 && amount.value > 0 && (!props.turnstileSiteKey || !!turnstileToken.value));

function apply(view: StoreOrderView) {
  order.value = view;
  if (!methodId.value || !view.paymentMethods.some((m) => m.id === methodId.value)) methodId.value = view.paymentMethods[0]?.id ?? '';
  if (!amount.value) amount.value = view.total;
}

async function refresh() {
  clearTimeout(timer);
  try {
    const result = await latest.run((signal) => api.order(props.token, signal));
    if (result.stale) return;
    apply(result.value);
    missing.value = false;
  } catch (e) {
    if (e instanceof StoreApiError && e.status === 404) missing.value = true;
    else if (!order.value) error.value = errorText(props.locale, e as StoreApiError);
  } finally {
    loading.value = false;
    // Sigue mirando mientras el pedido esta abierto: el vendedor acepta o confirma el pago sin que el comprador recargue.
    if (open.value && !missing.value) timer = setTimeout(refresh, 20_000);
  }
}

/** Una accion del comprador: el candado se toma ANTES de esperar nada (confirmacion o red), asi un doble clic no la repite. */
async function act(task: () => Promise<StoreOrderView>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  clearTimeout(timer);
  latest.cancel();
  try {
    apply(await task());
  } catch (e) {
    error.value = errorText(props.locale, e as StoreApiError);
    turnstile.value?.reset();
  } finally {
    busy.value = false;
    if (open.value) timer = setTimeout(refresh, 20_000);
  }
}

const cancel = () => act(async () => {
  if (!window.confirm(tr(props.locale, 'order.cancelConfirm'))) return order.value as StoreOrderView;
  return api.cancelOrder(props.token);
});

const report = () => act(async () => {
  const form = new FormData();
  form.set('methodId', methodId.value);
  form.set('reference', reference.value.trim());
  form.set('amount', String(amount.value));
  form.set('paidOn', paidOn.value);
  if (file.value) form.set('file', file.value);
  const view = await api.reportPayment(props.token, form, turnstileToken.value || undefined);
  reference.value = '';
  file.value = null;
  return view;
});

onMounted(refresh);
onBeforeUnmount(() => { clearTimeout(timer); latest.cancel(); });
</script>

<template>
  <section class="sk-order" :aria-busy="loading">
    <p v-if="missing" role="alert" class="sk-error">{{ tr(locale, 'order.notFound') }}</p>
    <p v-else-if="loading && !order">…</p>
    <p v-else-if="!order" role="alert" class="sk-error">{{ error }}</p>
    <template v-else>
      <h2>{{ tr(locale, 'order.number', { number: order.number }) }}</h2>
      <p class="sk-status" role="status">{{ tr(locale, `order.${order.status}`) }}</p>
      <ul class="sk-lines">
        <li v-for="(l, i) in order.lines" :key="i"><span class="sk-name">{{ l.name }}<small v-if="l.variantName"> · {{ l.variantName }}</small> × {{ l.quantity }}</span><span>{{ money(l.lineTotal) }}</span></li>
      </ul>
      <dl class="sk-totals">
        <dt>{{ tr(locale, 'cart.subtotal') }}</dt><dd>{{ money(order.subtotal) }}</dd>
        <template v-if="order.fulfillment === 'DELIVERY'"><dt>{{ tr(locale, 'cart.delivery') }}</dt><dd>{{ money(order.deliveryFee) }}</dd></template>
        <dt>{{ tr(locale, 'cart.total') }}</dt><dd>{{ money(order.total) }}</dd>
      </dl>

      <div v-if="order.paymentMethods.length" class="sk-pay">
        <h3>{{ tr(locale, 'order.payHow') }}</h3>
        <article v-for="m in order.paymentMethods" :key="m.id">
          <h4>{{ m.label }}</h4>
          <dl><template v-for="f in m.fields" :key="f.key"><dt>{{ props.locale === 'en' && f.label.en ? f.label.en : f.label.es }}</dt><dd>{{ f.value }}</dd></template></dl>
        </article>
      </div>

      <p v-if="pendingReview" role="status" class="sk-ok">{{ tr(locale, 'order.waitingReview') }}</p>
      <form v-if="order.canReport" class="sk-report" @submit.prevent="report">
        <fieldset :disabled="busy">
          <legend>{{ tr(locale, 'order.report') }}</legend>
          <label>{{ tr(locale, 'order.method') }}<select v-model="methodId" required><option v-for="m in order.paymentMethods" :key="m.id" :value="m.id">{{ m.label }}</option></select></label>
          <label>{{ tr(locale, 'order.reference') }}<input v-model="reference" required minlength="3" maxlength="80" /></label>
          <label>{{ tr(locale, 'order.amount') }}<input v-model.number="amount" type="number" required min="1" /></label>
          <label>{{ tr(locale, 'order.paidOn') }}<input v-model="paidOn" type="date" required /></label>
          <label>{{ tr(locale, 'order.proof') }}<input type="file" accept="image/jpeg,image/png,image/webp" @change="file = ($event.target as HTMLInputElement).files?.[0] ?? null" /></label>
        </fieldset>
        <Turnstile ref="turnstile" :site-key="turnstileSiteKey" @token="turnstileToken = $event" />
        <button type="submit" class="sk-button" :disabled="!canSend">{{ busy ? tr(locale, 'order.sending') : tr(locale, 'order.send') }}</button>
      </form>

      <ul v-if="order.payments.length" class="sk-payments" :aria-label="tr(locale, 'order.payments')">
        <li v-for="p in order.payments" :key="p.id">{{ p.reference }} · {{ money(p.amount) }} · {{ p.paidOn }}
          <span v-if="p.status === 'REJECTED'" class="sk-error">{{ tr(locale, 'order.rejectedPayment', { reason: p.rejectionReason ?? '' }) }}</span>
        </li>
      </ul>

      <p v-if="error" role="alert" class="sk-error">{{ error }}</p>
      <div class="sk-actions">
        <button type="button" class="sk-link" :disabled="busy" @click="refresh">{{ tr(locale, 'order.refresh') }}</button>
        <button v-if="order.canCancel" type="button" class="sk-link" :disabled="busy" @click="cancel">{{ tr(locale, 'order.cancel') }}</button>
      </div>
    </template>
  </section>
</template>
