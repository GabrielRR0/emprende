<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { SITE_TRANSITIONS, useSiteTransition } from '../composables/useSiteTransition';

const props = defineProps<{ siteId: string }>();
const { t } = useI18n();
const { site, current, loading, saving, error, saved, load, choose } = useSiteTransition(props.siteId);
</script>

<template>
  <div class="card grid gap-4">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="grid gap-1">
        <h3 class="text-lg font-bold">{{ t('transition.title') }}</h3>
        <p class="hint">{{ t('transition.help') }}</p>
      </div>
      <span v-if="saved" class="chip chip-ok" role="status">✓ {{ t('transition.saved') }}</span>
    </header>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load">{{ t('common.retry') }}</button></p>

    <div v-if="site" class="tiles" role="radiogroup" :aria-label="t('transition.title')">
      <button v-for="kind in SITE_TRANSITIONS" :key="kind" type="button" role="radio" class="tile" :class="{ on: current === kind }" :aria-checked="current === kind" :disabled="saving" @click="choose(kind)">
        <span class="mini" aria-hidden="true"><span class="mini-page" :class="`m-${kind}`"><span class="mini-bar"></span><span class="mini-line"></span><span class="mini-line short"></span></span></span>
        <span class="tile-name">{{ t(`transition.kinds.${kind}.name`) }}<span v-if="current === kind" class="tile-check" aria-hidden="true">✓</span></span>
        <span class="hint">{{ t(`transition.kinds.${kind}.text`) }}</span>
      </button>
    </div>
    <p class="hint">{{ t('transition.hover') }} {{ t('transition.note') }}</p>
  </div>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
.tile { display: grid; align-content: start; gap: 6px; padding: 12px; border-radius: 18px; text-align: left; cursor: pointer; color: var(--ink); background: var(--fill); border: 2px solid transparent; transition: transform 0.25s, border-color 0.25s, background 0.25s; }
.tile:hover:not(:disabled) { transform: translateY(-2px); }
.tile:focus-visible { outline: 3px solid var(--acc); outline-offset: 2px; }
.tile.on { background: var(--acc-soft); border-color: var(--acc); }
.tile:disabled { opacity: 0.7; cursor: progress; }
.tile-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 700; font-size: 0.95rem; }
.tile-check { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 99px; background: var(--acc); color: var(--on-acc); font-size: 0.75rem; }
.mini { display: grid; height: 74px; padding: 7px; border-radius: 12px; overflow: hidden; background: var(--glass); }
.mini-page { display: grid; align-content: center; gap: 6px; padding: 8px 10px; border-radius: 8px; background: var(--acc-soft); }
.mini-bar { height: 9px; width: 45%; border-radius: 4px; background: var(--acc); }
.mini-line { height: 6px; border-radius: 3px; background: var(--glassb); }
.mini-line.short { width: 60%; }
/* La muestra se mueve al pasar el mouse o al elegirla; quieta en el resto para no distraer. */
.tile:hover .m-fade, .tile.on .m-fade { animation: m-fade 1.6s ease infinite; }
.tile:hover .m-slide, .tile.on .m-slide { animation: m-slide 1.6s cubic-bezier(0.2, 0.7, 0.2, 1) infinite; }
.tile:hover .m-zoom, .tile.on .m-zoom { animation: m-zoom 1.6s cubic-bezier(0.2, 0.7, 0.2, 1) infinite; }
.tile:hover .m-blur, .tile.on .m-blur { animation: m-blur 1.6s ease infinite; }
@keyframes m-fade { 0% { opacity: 0; } 40%, 100% { opacity: 1; } }
@keyframes m-slide { 0% { opacity: 0; transform: translateX(40px); } 40%, 100% { opacity: 1; transform: none; } }
@keyframes m-zoom { 0% { opacity: 0; transform: scale(1.15); } 40%, 100% { opacity: 1; transform: none; } }
@keyframes m-blur { 0% { opacity: 0; filter: blur(8px); } 40%, 100% { opacity: 1; filter: none; } }
@media (prefers-reduced-motion: reduce) { .mini-page { animation: none !important; } }
</style>
