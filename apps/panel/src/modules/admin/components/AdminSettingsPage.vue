<script setup lang="ts">
import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { ADDRESS_MODE_KEY, BILLING_KEY, useAdminSettings } from '../composables/useAdminSettings';

const { t } = useI18n();
const data = useAdminSettings();
const { settings, loading, error, busy, actionError, billingOn, addressMode, mail, testing } = data;
const ADDRESS_MODES = ['path', 'subdomain'] as const;
/** Lo que se escribe en cada ajuste antes de guardar. */
const drafts = reactive<Record<string, string>>({});

async function save(key: string) {
  const value = drafts[key]?.trim();
  if (value && (await data.save(key, value))) drafts[key] = '';
}
</script>

<template>
  <section class="grid gap-5">
    <p v-if="error || actionError" class="alert" role="alert">{{ error || actionError }} <button v-if="error" class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <template v-else-if="!error">
      <label class="card flex items-center justify-between gap-4 cursor-pointer">
        <span class="grid gap-1"><strong>{{ t('admin.billingTitle') }}</strong><span class="hint">{{ billingOn ? t('admin.billingOn') : t('admin.billingOff') }}</span></span>
        <input type="checkbox" role="switch" class="h-6 w-11 cursor-pointer" :checked="billingOn" :disabled="busy.includes(BILLING_KEY)" :aria-label="t('admin.billingTitle')" @change="data.setBilling(($event.target as HTMLInputElement).checked)" />
      </label>

      <fieldset class="card grid gap-3 m-0" :disabled="busy.includes(ADDRESS_MODE_KEY)">
        <legend class="font-bold px-1">{{ t('admin.address.title') }}</legend>
        <p class="hint">{{ t('admin.address.help') }}</p>
        <label v-for="mode in ADDRESS_MODES" :key="mode" class="flex gap-3 items-start cursor-pointer">
          <input type="radio" name="address-mode" class="mt-1" :value="mode" :checked="addressMode === mode" @change="data.setAddressMode(mode)" />
          <span class="grid gap-1"><strong>{{ t(`admin.address.${mode}`) }}</strong><span class="hint">{{ t(`admin.address.${mode}Help`) }}</span></span>
        </label>
        <p class="hint">{{ t('admin.address.delay') }}</p>
      </fieldset>

      <ul class="grid gap-3 p-0 m-0 list-none">
        <li v-for="setting in settings.filter((s) => s.key !== BILLING_KEY && s.key !== ADDRESS_MODE_KEY)" :key="setting.key" class="card grid gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="grid gap-1"><strong>{{ setting.label }}</strong><span class="hint">{{ setting.key }}</span></div>
            <span class="chip" :class="{ 'chip-ok': setting.configured }">{{ setting.configured ? (setting.secret ? setting.preview : setting.value) : t('admin.notConfigured') }}</span>
          </div>
          <form class="flex gap-2 flex-wrap" @submit.prevent="save(setting.key)">
            <input v-model="drafts[setting.key]" class="input !w-72" :type="setting.secret ? 'password' : 'text'" maxlength="300" autocomplete="off" :placeholder="t('admin.newValue')" :aria-label="setting.label" />
            <button class="btn" type="submit" :disabled="busy.includes(setting.key) || !drafts[setting.key]?.trim()">{{ t('common.save') }}</button>
            <button v-if="setting.configured" class="btn btn-quiet" type="button" :disabled="busy.includes(setting.key)" @click="data.remove(setting.key)">{{ t('admin.clear') }}</button>
          </form>
        </li>
      </ul>

      <div class="card grid gap-3 justify-items-start">
        <strong>{{ t('admin.mailTest') }}</strong>
        <p class="hint">{{ t('admin.mailTestHelp') }}</p>
        <button class="btn btn-quiet" type="button" :disabled="testing" @click="data.testMail()">{{ testing ? t('common.loading') : t('admin.mailTestSend') }}</button>
        <p v-if="mail" class="alert" :class="mail.ok ? '!bg-[var(--okb)] !text-[var(--ok)]' : ''" role="status">{{ mail.ok ? t('admin.mailTestOk', { to: mail.to }) : mail.error }}</p>
      </div>
    </template>
  </section>
</template>
