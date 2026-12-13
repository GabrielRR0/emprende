<script setup lang="ts">
import { computed } from 'vue';
import { barWidth } from '../utils/stats-view';

/** Lista de cifras con una barra proporcional (CSS puro, sin graficos). */
const props = defineProps<{ title: string; rows: Array<{ key: string; label: string; count: number }>; empty: string }>();
const max = computed(() => Math.max(0, ...props.rows.map((row) => row.count)));
</script>

<template>
  <div class="card grid gap-3 content-start">
    <h3 class="font-bold">{{ title }}</h3>
    <p v-if="rows.length === 0" class="hint">{{ empty }}</p>
    <ul v-else class="grid gap-2 p-0 m-0 list-none">
      <li v-for="row in rows" :key="row.key" class="grid gap-1">
        <div class="flex justify-between gap-3 text-sm"><span>{{ row.label }}</span><strong>{{ row.count }}</strong></div>
        <div class="h-2 rounded-full" style="background: var(--fill)"><div class="h-2 rounded-full" :style="{ width: `${barWidth(row.count, max)}%`, background: 'var(--acc)' }"></div></div>
      </li>
    </ul>
  </div>
</template>
