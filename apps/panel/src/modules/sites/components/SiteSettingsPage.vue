<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { SITE_CURRENCIES, useSiteCurrency } from '../composables/useSiteCurrency';
import { useSiteLanguages } from '../composables/useSiteLanguages';
import BrandColorCard from './BrandColorCard.vue';

const { t } = useI18n();
const route = useRoute();
const { site, english, loading, saving, error, saved, load, setEnglish } = useSiteLanguages(String(route.params.siteId));
const money = useSiteCurrency(String(route.params.siteId));
</script>

<template>
  <section class="grid gap-5">
    <header class="grid gap-1">
      <h2 class="text-xl font-bold">{{ t('settings.title') }}</h2>
      <p class="hint">{{ t('settings.help') }}</p>
    </header>
    <BrandColorCard :site-id="String(route.params.siteId)" />
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>

    <div v-if="money.site.value" class="card grid gap-4">
      <div class="grid gap-1">
        <h3 class="text-lg font-bold">{{ t('settings.currency') }}</h3>
        <p class="hint">{{ t('settings.currencyHelp') }}</p>
      </div>
      <div class="seg" role="group" :aria-label="t('settings.currency')">
        <button v-for="code in SITE_CURRENCIES" :key="code" type="button" class="seg-btn" :aria-pressed="money.site.value.currency === code" :disabled="money.saving.value" @click="money.setCurrency(code)">{{ t(`settings.currencies.${code}`) }}</button>
      </div>
      <p v-if="money.error.value" class="alert" role="alert">{{ money.error.value }}</p>
      <p v-if="money.saved.value" class="alert !bg-[var(--okb)] !text-[var(--ok)]" role="status">{{ t('settings.currencySaved') }}</p>
    </div>

    <div v-if="site" class="card grid gap-4">
      <div class="grid gap-1">
        <h3 class="text-lg font-bold">{{ t('settings.languages') }}</h3>
        <p class="hint">{{ t('settings.languagesHelp') }}</p>
      </div>
      <div class="flex items-center gap-3 p-3 rounded-2xl" style="background: var(--fill)">
        <span class="chip chip-ok">ES</span>
        <div class="grid"><strong class="text-sm">{{ t('settings.spanish') }}</strong><span class="hint">{{ t('settings.spanishNote') }}</span></div>
      </div>
      <label class="flex items-center justify-between gap-4 p-3 rounded-2xl cursor-pointer" style="background: var(--fill)">
        <span class="flex items-center gap-3">
          <span class="chip" :class="{ 'chip-ok': english }">EN</span>
          <span class="grid"><strong class="text-sm">{{ t('settings.english') }}</strong><span class="hint">{{ english ? t('settings.englishOn') : t('settings.englishOff') }}</span></span>
        </span>
        <input type="checkbox" role="switch" class="h-6 w-11 cursor-pointer" :checked="english" :disabled="saving" :aria-label="t('settings.english')" @change="setEnglish(($event.target as HTMLInputElement).checked)" />
      </label>
      <p v-if="saved" class="alert !bg-[var(--okb)] !text-[var(--ok)]" role="status">{{ english ? t('settings.savedOn') : t('settings.savedOff') }}</p>
    </div>
  </section>
</template>
