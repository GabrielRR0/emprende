<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute } from 'vue-router';
import { formatMoney, isCurrency, ORDER_STATUSES } from '@app/shared';
import { useOrders } from '../composables/useOrders';
import { statusChip } from '../utils/status';

const { t, locale } = useI18n();
const route = useRoute();
const siteId = String(route.params.siteId);
const data = useOrders(siteId);
const { items, status, loading, loadingMore, error, nextCursor } = data;
const money = (amount: number, currency: string) => formatMoney(amount, isCurrency(currency) ? currency : 'CLP', locale.value === 'en' ? 'en' : 'es');
const when = (iso: string) => new Date(iso).toLocaleString(locale.value === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'medium', timeStyle: 'short' });
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <h2 class="text-xl font-bold">{{ t('orders.title') }}</h2>
      <p class="hint">{{ t('orders.help') }}</p>
    </header>
    <div class="seg self-start" role="group" :aria-label="t('orders.filter')">
      <button type="button" class="seg-btn" :aria-pressed="status === ''" @click="status = ''">{{ t('orders.all') }}</button>
      <button v-for="s in ORDER_STATUSES" :key="s" type="button" class="seg-btn" :aria-pressed="status === s" @click="status = s">{{ t(`orders.status.${s}`) }}</button>
    </div>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="!error">
      <p v-if="items.length === 0" class="card hint">{{ t(status ? 'orders.noneFiltered' : 'orders.none') }}</p>
      <ul v-else class="grid gap-3 p-0 m-0 list-none">
        <li v-for="order in items" :key="order.id">
          <RouterLink class="card flex flex-wrap items-center justify-between gap-3 no-underline" style="color: var(--ink)" :to="{ name: 'order', params: { siteId, orderId: order.id } }">
            <div class="grid gap-1">
              <div class="flex items-center gap-2 flex-wrap"><strong>#{{ order.number }} · {{ order.customerName }}</strong><span class="chip" :class="statusChip(order.status)">{{ t(`orders.status.${order.status}`) }}</span></div>
              <span class="hint">{{ t(order.fulfillment === 'DELIVERY' ? 'orders.delivery' : 'orders.pickup') }} · {{ when(order.createdAt) }}</span>
            </div>
            <strong>{{ money(order.total, order.currency) }}</strong>
          </RouterLink>
        </li>
      </ul>
      <button v-if="nextCursor" class="btn btn-quiet self-start" type="button" :disabled="loadingMore" @click="data.more()">{{ loadingMore ? t('common.loading') : t('orders.more') }}</button>
    </template>
  </section>
</template>
