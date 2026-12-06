<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { setLocale } from '@/support/i18n';

const { locale } = useI18n();
</script>

<template>
  <div class="flex gap-1" role="group" aria-label="Idioma / Language">
    <button v-for="code in (['es', 'en'] as const)" :key="code" type="button" class="btn btn-quiet !px-2 !py-1 text-xs" :aria-pressed="locale === code" :class="{ '!bg-gray-200': locale === code }" @click="setLocale(code)">{{ code.toUpperCase() }}</button>
  </div>
</template>
