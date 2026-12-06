<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{ siteKey: string | null }>();
const emit = defineEmits<{ token: [token: string] }>();
const el = ref<HTMLElement | null>(null);
let widgetId: string | null = null;

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
const api = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

function loadScript(): Promise<void> {
  if (api()) return Promise.resolve();
  return new Promise((ok, fail) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
    const script = existing ?? Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
    script.dataset.turnstile = '1';
    script.addEventListener('load', () => ok());
    script.addEventListener('error', () => fail(new Error('turnstile')));
    if (!existing) document.head.append(script);
  });
}

/** Pide otro token (cada uno sirve una sola vez: despues de un intento fallido hay que renovarlo). */
function reset() {
  emit('token', '');
  if (widgetId && api()) api()!.reset(widgetId);
}
defineExpose({ reset });

onMounted(async () => {
  if (!props.siteKey || !el.value) return;
  await loadScript().catch(() => undefined);
  if (!api() || !el.value) return;
  widgetId = api()!.render(el.value, {
    sitekey: props.siteKey,
    callback: (token: string) => emit('token', token),
    'expired-callback': () => emit('token', ''),
    'error-callback': () => emit('token', ''),
  });
});
onBeforeUnmount(() => {
  if (widgetId && api()) api()!.remove(widgetId);
});
</script>

<template><div v-if="siteKey" ref="el" class="sk-turnstile"></div></template>
