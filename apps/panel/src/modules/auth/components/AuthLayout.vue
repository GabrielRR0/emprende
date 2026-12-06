<script setup lang="ts">
import { brand } from '@/config/brand';
import LanguageSwitch from '@/modules/shell/components/LanguageSwitch.vue';

defineProps<{ title: string }>();
</script>

<template>
  <main class="min-h-screen grid place-items-center p-4">
    <div class="w-full max-w-md grid gap-4">
      <div class="flex items-center justify-between">
        <span class="text-xl font-extrabold">{{ brand.name }}</span>
        <LanguageSwitch />
      </div>
      <section class="card grid gap-4">
        <h1 class="text-2xl font-extrabold">{{ title }}</h1>
        <slot />
      </section>
    </div>
  </main>
</template>
