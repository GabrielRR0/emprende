<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { SITE_MODES, useSiteMode } from '../composables/useSiteMode';

const props = defineProps<{ siteId: string }>();
const { t } = useI18n();
const { site, current, loading, saving, error, saved, load, choose } = useSiteMode(props.siteId);
</script>

<template>
  <div class="card grid gap-4">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="grid gap-1">
        <h3 class="text-lg font-bold">{{ t('colorMode.title') }}</h3>
        <p class="hint">{{ t('colorMode.help') }}</p>
      </div>
      <span v-if="saved" class="chip chip-ok" role="status">✓ {{ t('colorMode.saved') }}</span>
    </header>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>
    <div v-if="site" class="tiles" role="radiogroup" :aria-label="t('colorMode.title')">
      <button v-for="kind in SITE_MODES" :key="kind" type="button" role="radio" class="tile" :class="{ on: current === kind }" :aria-checked="current === kind" :disabled="saving" @click="choose(kind)">
        <span class="mini" aria-hidden="true"><span class="half light" :class="{ dim: kind === 'dark' }"></span><span class="half dark" :class="{ dim: kind === 'light' }"></span></span>
        <span class="tile-name">{{ t(`colorMode.kinds.${kind}.name`) }}<span v-if="current === kind" class="tile-check" aria-hidden="true">✓</span></span>
        <span class="hint">{{ t(`colorMode.kinds.${kind}.text`) }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
.tile { display: grid; align-content: start; gap: 6px; padding: 12px; border-radius: 18px; text-align: left; cursor: pointer; color: var(--ink); background: var(--fill); border: 2px solid transparent; transition: transform 0.25s, border-color 0.25s, background 0.25s; }
.tile:hover:not(:disabled) { transform: translateY(-2px); }
.tile:focus-visible { outline: 3px solid var(--acc); outline-offset: 2px; }
.tile.on { background: var(--acc-soft); border-color: var(--acc); }
.tile:disabled { opacity: 0.7; cursor: progress; }
.tile-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 700; font-size: 0.95rem; }
.tile-check { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 99px; background: var(--acc); color: var(--on-acc); font-size: 0.75rem; }
.mini { display: flex; height: 58px; border-radius: 12px; overflow: hidden; border: 1px solid var(--glassb); }
.half { flex: 1; }
.half.light { background: #f5ede0; }
.half.dark { background: #1c1612; }
.half.dim { flex: 0.0001; }
</style>
