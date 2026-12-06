<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppShell from '@/modules/shell/components/AppShell.vue';

const route = useRoute();
const inside = computed(() => route.meta.auth === true);
</script>

<template>
  <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <AppShell v-if="inside"><RouterView /></AppShell>
  <RouterView v-else />
</template>
