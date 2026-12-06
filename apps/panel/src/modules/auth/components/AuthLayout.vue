<script setup lang="ts">
import { brand } from '@/config/brand';
import { AppearanceMenu } from '@/support/appearance';

defineProps<{ title: string }>();
</script>

<template>
  <main class="relative z-1 min-h-screen grid place-items-center p-4">
    <div class="w-full max-w-md grid gap-5">
      <div class="flex items-center justify-between">
        <span class="brand"><span class="brand-mark" aria-hidden="true"></span>{{ brand.name }}</span>
        <AppearanceMenu />
      </div>
      <section class="card grid gap-4 !p-8">
        <h1 class="text-3xl font-bold">{{ title }}</h1>
        <slot />
      </section>
    </div>
  </main>
</template>
