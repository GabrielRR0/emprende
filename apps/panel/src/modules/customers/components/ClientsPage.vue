<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useCustomers } from '../composables/useCustomers';
import { useLeads } from '../composables/useLeads';

const { t, locale } = useI18n();
const siteId = String(useRoute().params.siteId);
const clients = useCustomers(siteId);
const messages = useLeads(siteId);
const tab = ref<'customers' | 'leads'>('customers');
const when = (iso: string) => new Date(iso).toLocaleString(locale.value === 'en' ? 'en-US' : 'es-CL', { dateStyle: 'medium', timeStyle: 'short' });
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <h2 class="text-xl font-bold">{{ t('clients.title') }}</h2>
      <p class="hint">{{ t('clients.help') }}</p>
    </header>
    <div class="seg self-start" role="group" :aria-label="t('clients.title')">
      <button type="button" class="seg-btn !min-h-10 px-4" :aria-pressed="tab === 'customers'" @click="tab = 'customers'">{{ t('clients.customers') }}</button>
      <button type="button" class="seg-btn !min-h-10 px-4" :aria-pressed="tab === 'leads'" @click="tab = 'leads'">{{ t('clients.messages') }}<span v-if="messages.unread.value > 0" class="chip chip-accent ml-2">{{ messages.unread.value }}</span></button>
    </div>

    <template v-if="tab === 'customers'">
      <form class="flex gap-2 flex-wrap" role="search" @submit.prevent="clients.load()">
        <input v-model="clients.q.value" class="input !w-72" type="search" maxlength="60" :placeholder="t('clients.search')" :aria-label="t('clients.search')" />
        <button class="btn btn-quiet" type="submit">{{ t('clients.searchGo') }}</button>
      </form>
      <p v-if="clients.error.value" class="alert" role="alert">{{ clients.error.value }} <button class="btn btn-quiet !py-1" type="button" @click="clients.load()">{{ t('common.retry') }}</button></p>
      <p v-if="clients.loading.value" class="hint" role="status">{{ t('common.loading') }}</p>
      <template v-else-if="!clients.error.value">
        <p v-if="clients.items.value.length === 0" class="card hint">{{ t('clients.noCustomers') }}</p>
        <ul v-else class="grid gap-3 p-0 m-0 list-none">
          <li v-for="c in clients.items.value" :key="c.id" class="card flex flex-wrap items-center justify-between gap-3">
            <div class="grid gap-1">
              <strong>{{ c.name }}</strong>
              <span class="hint flex gap-3 flex-wrap">
                <a v-if="c.phone" :href="`tel:${c.phone}`">{{ c.phone }}</a>
                <a v-if="c.email" :href="`mailto:${c.email}`">{{ c.email }}</a>
              </span>
            </div>
            <div class="grid gap-1 text-right">
              <span class="hint">{{ t('clients.ordersCount', { n: c.ordersCount }, c.ordersCount) }} · {{ t('clients.messagesCount', { n: c.leadsCount }, c.leadsCount) }}</span>
              <span class="hint">{{ t('clients.lastSeen', { date: when(c.lastSeenAt) }) }}</span>
            </div>
          </li>
        </ul>
        <button v-if="clients.nextCursor.value" class="btn btn-quiet self-start" type="button" :disabled="clients.loadingMore.value" @click="clients.more()">{{ clients.loadingMore.value ? t('common.loading') : t('clients.more') }}</button>
      </template>
    </template>

    <template v-else>
      <p v-if="messages.error.value" class="alert" role="alert">{{ messages.error.value }} <button class="btn btn-quiet !py-1" type="button" @click="messages.load()">{{ t('common.retry') }}</button></p>
      <p v-if="messages.loading.value" class="hint" role="status">{{ t('common.loading') }}</p>
      <template v-else-if="!messages.error.value">
        <p v-if="messages.items.value.length === 0" class="card hint">{{ t('clients.noMessages') }}</p>
        <ul v-else class="grid gap-3 p-0 m-0 list-none">
          <li v-for="m in messages.items.value" :key="m.id" class="card grid gap-2" :style="{ opacity: m.read ? 0.75 : 1 }">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 flex-wrap"><strong>{{ m.name }}</strong><span v-if="!m.read" class="chip chip-accent">{{ t('clients.new') }}</span></div>
              <span class="hint">{{ when(m.createdAt) }}</span>
            </div>
            <p class="whitespace-pre-line">{{ m.message }}</p>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="hint flex gap-3 flex-wrap"><a v-if="m.phone" :href="`tel:${m.phone}`">{{ m.phone }}</a><a v-if="m.email" :href="`mailto:${m.email}`">{{ m.email }}</a></span>
              <button class="btn btn-quiet !min-h-10" type="button" :disabled="messages.busy.value.includes(m.id)" @click="messages.setRead(m, !m.read)">{{ m.read ? t('clients.markUnread') : t('clients.markRead') }}</button>
            </div>
          </li>
        </ul>
        <button v-if="messages.nextCursor.value" class="btn btn-quiet self-start" type="button" :disabled="messages.loadingMore.value" @click="messages.more()">{{ messages.loadingMore.value ? t('common.loading') : t('clients.more') }}</button>
      </template>
    </template>
  </section>
</template>
