<script setup lang="ts">
/** Iconos de trazo para el menu (decorativos: el texto va al lado). */
defineProps<{ name: 'sites' | 'plus' | 'pin' | 'template' | 'edit' }>();
const paths = { sites: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z', plus: 'M12 5v14M5 12h14', template: 'M4 20c3 0 5-1 5-3.5L16 7l-2-2L7 12c-2 0-3 1-3 3zM15 4l2-2 5 5-2 2z', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4' } as const;
</script>

<template>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0"><path :d="paths[name]" /></svg>
</template>
