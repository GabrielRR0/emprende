<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { setLocale } from '@/support/i18n';
import { ACCENTS } from './palette';
import { appearance, setAccent, setTheme } from './state';

/** Idioma, tema y color en UN solo lugar: este menu. */
const { t, locale } = useI18n();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);

const outside = (event: PointerEvent) => {
  if (open.value && root.value && !root.value.contains(event.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('pointerdown', outside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside));

function onEscape() {
  if (!open.value) return;
  open.value = false;
  trigger.value?.focus();
}

const sameColor = (a: string) => a.toLowerCase() === appearance.accent.toLowerCase();
</script>

<template>
  <div ref="root" class="relative" @keydown.esc="onEscape">
    <button ref="trigger" type="button" class="glass menu-trigger" aria-haspopup="dialog" :aria-expanded="open" aria-controls="appearance-panel" @click="open = !open">
      <span class="menu-dot" aria-hidden="true"></span>{{ t('appearance.title') }}
    </button>

    <div v-if="open" id="appearance-panel" class="menu-panel" role="dialog" :aria-label="t('appearance.title')">
      <strong class="menu-title">{{ t('appearance.title') }}</strong>

      <div class="menu-group" role="group" :aria-label="t('appearance.language')">
        <span class="menu-label">{{ t('appearance.language') }}</span>
        <div class="seg">
          <button type="button" class="seg-btn" :aria-pressed="locale === 'es'" @click="setLocale('es')">Español</button>
          <button type="button" class="seg-btn" :aria-pressed="locale === 'en'" @click="setLocale('en')">English</button>
        </div>
      </div>

      <div class="menu-group" role="group" :aria-label="t('appearance.theme')">
        <span class="menu-label">{{ t('appearance.theme') }}</span>
        <div class="seg">
          <button type="button" class="seg-btn" :aria-pressed="appearance.theme === 'light'" @click="setTheme('light')">{{ t('appearance.light') }}</button>
          <button type="button" class="seg-btn" :aria-pressed="appearance.theme === 'dark'" @click="setTheme('dark')">{{ t('appearance.dark') }}</button>
        </div>
      </div>

      <div class="menu-group" role="group" :aria-label="t('appearance.color')">
        <span class="menu-label">{{ t('appearance.color') }}</span>
        <div class="flex flex-wrap">
          <button v-for="color in ACCENTS" :key="color.key" type="button" class="swatch" :aria-label="t(`appearance.colors.${color.key}`)" :aria-pressed="sameColor(color.value)" @click="setAccent(color.value)">
            <span class="swatch-dot" :style="{ background: color.value }"></span>
          </button>
          <label class="swatch" :aria-label="t('appearance.custom')">
            <input type="color" class="swatch-input" :value="appearance.accent" @input="setAccent(($event.target as HTMLInputElement).value)" />
          </label>
        </div>
        <span class="hint">{{ t('appearance.hint') }}</span>
      </div>
    </div>
  </div>
</template>
