<script setup lang="ts">
import type { TemplateLook } from '../utils/template-look';

/** Miniatura de una plantilla: una portada dibujada con sus colores, su forma de botones y el color de marca del sitio. */
defineProps<{ look: TemplateLook }>();
</script>

<template>
  <div class="grid gap-3 p-3.5 overflow-hidden" :style="{ aspectRatio: '16 / 11', background: look.bg, borderRadius: '14px', border: '1px solid var(--line)' }" aria-hidden="true">
    <div class="flex justify-between items-center">
      <span class="h-2 w-14 rounded" :style="{ background: look.ink }"></span>
      <span class="h-[7px] w-20 rounded opacity-50" :style="{ background: look.mut }"></span>
    </div>
    <div class="flex gap-3 items-center min-h-0">
      <div class="flex-1 grid gap-2 content-center">
        <span class="h-[11px] w-12" :style="{ background: look.chipBg, borderRadius: look.pill }"></span>
        <span class="h-[11px] w-11/12 rounded" :style="{ background: look.ink }"></span>
        <span class="h-[11px] w-3/4 rounded" :style="{ background: look.ink }"></span>
        <span class="h-5 w-16 mt-1" :style="{ background: look.brand, borderRadius: look.pill }"></span>
      </div>
      <div class="flex-1 h-full" :style="{ background: look.image, borderRadius: look.radius }"></div>
    </div>
  </div>
</template>
