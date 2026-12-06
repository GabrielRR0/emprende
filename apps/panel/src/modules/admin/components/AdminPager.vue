<script setup lang="ts">
import { useI18n } from 'vue-i18n';

defineProps<{ page: number; pageCount: number; disabled?: boolean }>();
const emit = defineEmits<{ go: [page: number] }>();
const { t } = useI18n();
</script>

<template>
  <nav v-if="pageCount > 1" class="flex items-center gap-3" :aria-label="t('admin.pages')">
    <button class="btn btn-quiet !min-h-10" type="button" :disabled="disabled || page <= 1" @click="emit('go', page - 1)">←</button>
    <span class="hint">{{ t('admin.pageOf', { page, count: pageCount }) }}</span>
    <button class="btn btn-quiet !min-h-10" type="button" :disabled="disabled || page >= pageCount" @click="emit('go', page + 1)">→</button>
  </nav>
</template>
