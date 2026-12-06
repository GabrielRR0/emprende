<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute } from 'vue-router';
import { formatMoney, isCurrency, nextOrderStatus, type CurrencyCode, type OrderAction as SharedAction } from '@app/shared';
import { toMinorUnits } from '@/lib/money';
import { useOrder } from '../composables/useOrder';
import type { OrderPayment } from '../services/orders.service';
import { statusChip } from '../utils/status';

const { t, locale } = useI18n();
const route = useRoute();
const siteId = String(route.params.siteId);
const data = useOrder(siteId, String(route.params.orderId));
const { order, loading, busy, error } = data;

const note = ref('');
const fee = ref('');
const rejecting = ref<string | null>(null);
const reason = ref('');
const currency = computed<CurrencyCode>(() => (order.value && isCurrency(order.value.currency) ? order.value.currency : 'CLP'));
const money = (amount: number) => formatMoney(amount, currency.value, locale.value === 'en' ? 'en' : 'es');
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale.value === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const can = (action: SharedAction) => !!order.value && nextOrderStatus(order.value.status, action, 'merchant') !== null;
const feeMinor = computed(() => (fee.value.trim() ? toMinorUnits(fee.value, currency.value) : undefined));
const feeInvalid = computed(() => fee.value.trim() !== '' && feeMinor.value === null);
const canDecide = (p: OrderPayment) => p.status === 'SUBMITTED' && order.value?.status === 'ACCEPTED';

async function accept() {
  if (feeInvalid.value) return;
  const body: { deliveryFee?: number; merchantNote?: string } = {};
  if (order.value?.fulfillment === 'DELIVERY' && feeMinor.value !== undefined && feeMinor.value !== null) body.deliveryFee = feeMinor.value;
  if (note.value.trim()) body.merchantNote = note.value.trim();
  await data.act('accept', body);
}
async function close(action: 'reject' | 'cancel') {
  if (busy.value || !window.confirm(t(action === 'reject' ? 'orders.confirmReject' : 'orders.confirmCancel'))) return;
  await data.act(action, note.value.trim() ? { merchantNote: note.value.trim() } : {});
}
async function rejectPayment(id: string) {
  if (reason.value.trim().length < 3) return;
  if (await data.rejectPayment(id, reason.value.trim())) {
    rejecting.value = null;
    reason.value = '';
  }
}
</script>

<template>
  <section class="grid gap-5">
    <RouterLink :to="{ name: 'orders', params: { siteId } }" class="hint">← {{ t('orders.title') }}</RouterLink>
    <p v-if="error" class="alert" role="alert">{{ error }} <button v-if="!order" class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>

    <template v-else-if="order">
      <header class="flex flex-wrap items-center gap-3">
        <h2 class="text-xl font-bold">{{ t('orders.number', { n: order.number }) }}</h2>
        <span class="chip" :class="statusChip(order.status)">{{ t(`orders.status.${order.status}`) }}</span>
        <span class="hint">{{ when(order.createdAt) }}</span>
      </header>

      <div class="grid gap-4 md:grid-cols-2">
        <div class="card grid gap-1">
          <h3 class="font-bold">{{ t('orders.customer') }}</h3>
          <span>{{ order.customer.name }}</span>
          <a v-if="order.customer.phone" :href="`tel:${order.customer.phone}`" class="hint">{{ order.customer.phone }}</a>
          <a v-if="order.customer.email" :href="`mailto:${order.customer.email}`" class="hint">{{ order.customer.email }}</a>
          <span v-if="order.buyerNote" class="hint">“{{ order.buyerNote }}”</span>
        </div>
        <div class="card grid gap-1">
          <h3 class="font-bold">{{ t(order.fulfillment === 'DELIVERY' ? 'orders.delivery' : 'orders.pickup') }}</h3>
          <span v-if="order.deliveryAddress">{{ order.deliveryAddress }}</span>
          <span v-else class="hint">{{ t('orders.pickupHelp') }}</span>
          <span v-if="order.merchantNote" class="hint">{{ t('orders.yourNote') }}: {{ order.merchantNote }}</span>
        </div>
      </div>

      <div class="card grid gap-3">
        <h3 class="font-bold">{{ t('orders.items') }}</h3>
        <ul class="grid gap-2 p-0 m-0 list-none">
          <li v-for="(line, index) in order.lines" :key="index" class="flex justify-between gap-3">
            <span>{{ line.quantity }} × {{ line.name }}<span v-if="line.variantName" class="hint"> · {{ line.variantName }}</span></span>
            <span>{{ money(line.lineTotal) }}</span>
          </li>
        </ul>
        <div class="grid gap-1 pt-3" style="border-top: 1px solid var(--line)">
          <div class="flex justify-between hint"><span>{{ t('orders.subtotal') }}</span><span>{{ money(order.subtotal) }}</span></div>
          <div v-if="order.fulfillment === 'DELIVERY'" class="flex justify-between hint"><span>{{ t('orders.deliveryFee') }}</span><span>{{ money(order.deliveryFee) }}</span></div>
          <div class="flex justify-between font-bold text-lg"><span>{{ t('orders.total') }}</span><span>{{ money(order.total) }}</span></div>
        </div>
      </div>

      <div v-if="order.payments.length > 0" class="card grid gap-3">
        <h3 class="font-bold">{{ t('orders.payments') }}</h3>
        <ul class="grid gap-3 p-0 m-0 list-none">
          <li v-for="p in order.payments" :key="p.id" class="grid gap-2 p-3 rounded-2xl" style="background: var(--fill)">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong>{{ p.methodLabel }} · {{ money(p.amount) }}</strong>
              <span class="chip" :class="p.status === 'CONFIRMED' ? 'chip-ok' : p.status === 'SUBMITTED' ? 'chip-accent' : ''">{{ t(`orders.payStatus.${p.status}`) }}</span>
            </div>
            <span class="hint">{{ t('orders.reference') }}: {{ p.reference }} · {{ p.paidOn }}</span>
            <span v-if="p.rejectionReason" class="hint">{{ t('orders.reason') }}: {{ p.rejectionReason }}</span>
            <a v-if="p.proofUrl" :href="p.proofUrl" target="_blank" rel="noopener noreferrer" class="hint">{{ t('orders.proof') }} ↗</a>
            <template v-if="canDecide(p)">
              <div v-if="rejecting === p.id" class="grid gap-2">
                <label class="field">{{ t('orders.rejectReason') }}<input v-model="reason" class="input" minlength="3" maxlength="300" :disabled="busy" /></label>
                <div class="flex gap-2">
                  <button class="btn btn-danger" type="button" :disabled="busy || reason.trim().length < 3" @click="rejectPayment(p.id)">{{ t('orders.rejectPayment') }}</button>
                  <button class="btn btn-quiet" type="button" :disabled="busy" @click="rejecting = null">{{ t('common.cancel') }}</button>
                </div>
              </div>
              <div v-else class="flex gap-2">
                <button class="btn" type="button" :disabled="busy" @click="data.confirmPayment(p.id)">{{ t('orders.confirmPayment') }}</button>
                <button class="btn btn-quiet" type="button" :disabled="busy" @click="rejecting = p.id; reason = ''">{{ t('orders.rejectPayment') }}</button>
              </div>
            </template>
          </li>
        </ul>
      </div>

      <div v-if="can('accept') || can('cancel') || can('ship') || can('deliver')" class="card grid gap-4">
        <h3 class="font-bold">{{ t('orders.actions') }}</h3>
        <template v-if="can('accept')">
          <p class="hint">{{ t('orders.acceptHelp') }}</p>
          <label v-if="order.fulfillment === 'DELIVERY'" class="field">{{ t('orders.adjustFee', { currency }) }}
            <input v-model="fee" class="input !w-48" inputmode="decimal" :placeholder="String(order.deliveryFee)" :disabled="busy" />
            <span v-if="feeInvalid" class="alert" role="alert">{{ t('orders.feeInvalid') }}</span>
          </label>
        </template>
        <label v-if="can('accept') || can('cancel')" class="field">{{ t('orders.noteForBuyer') }} ({{ t('common.optional') }})
          <textarea v-model="note" class="input" rows="2" maxlength="500" :disabled="busy"></textarea>
        </label>
        <div class="flex flex-wrap gap-3">
          <button v-if="can('accept')" class="btn" type="button" :disabled="busy || feeInvalid" @click="accept">{{ t('orders.accept') }}</button>
          <button v-if="can('reject')" class="btn btn-quiet" type="button" :disabled="busy" @click="close('reject')">{{ t('orders.reject') }}</button>
          <button v-if="can('ship')" class="btn" type="button" :disabled="busy" @click="data.act('ship')">{{ t(order.fulfillment === 'DELIVERY' ? 'orders.ship' : 'orders.ready') }}</button>
          <button v-if="can('deliver')" class="btn" type="button" :disabled="busy" @click="data.act('deliver')">{{ t('orders.deliver') }}</button>
          <button v-if="can('cancel') && !can('reject')" class="btn btn-quiet" type="button" :disabled="busy" @click="close('cancel')">{{ t('orders.cancel') }}</button>
        </div>
      </div>
    </template>
  </section>
</template>
