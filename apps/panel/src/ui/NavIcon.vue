<script setup lang="ts">
/** Iconos de trazo para el menu (decorativos: el texto va al lado). */
defineProps<{ name: 'sites' | 'plus' | 'pin' | 'template' | 'edit' | 'home' | 'box' | 'orders' | 'users' | 'card' | 'plan' | 'gear' | 'moon' | 'shield' }>();
const paths = { home: 'M4 11l8-7 8 7M6 10v10h12V10', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', orders: 'M6 7h12l-1 12H7zM9 7a3 3 0 016 0', users: 'M16 20v-1a4 4 0 00-4-4H8a4 4 0 00-4 4v1M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M20 20v-1a4 4 0 00-3-3.9', card: 'M3 7h18v10H3zM3 11h18M7 15h3', plan: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z', gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.3l2-1.5-2-3.4-2.3.9a7 7 0 00-2.2-1.3L14 3h-4l-.4 2.4a7 7 0 00-2.2 1.3l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .9.1 1.3l-2 1.5 2 3.4 2.3-.9a7 7 0 002.2 1.3L10 21h4l.4-2.4a7 7 0 002.2-1.3l2.3.9 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z', moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', sites: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z', plus: 'M12 5v14M5 12h14', template: 'M4 20c3 0 5-1 5-3.5L16 7l-2-2L7 12c-2 0-3 1-3 3zM15 4l2-2 5 5-2 2z', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4' } as const;
</script>

<template>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0"><path :d="paths[name]" /></svg>
</template>
