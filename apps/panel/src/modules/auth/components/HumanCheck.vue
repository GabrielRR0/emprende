<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

/** Widget "no soy un robot" (Cloudflare Turnstile). Si el servidor lo tiene apagado (siteKey null) no dibuja nada. */
const props = defineProps<{ siteKey: string | null }>();
const emit = defineEmits<{ token: [token: string] }>();
const el = ref<HTMLElement | null>(null);
let widgetId: string | null = null;

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
const turnstile = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

function loadScript(): Promise<void> {
  if (turnstile()) return Promise.resolve();
  return new Promise((ok, fail) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
    const script = existing ?? Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
    script.dataset.turnstile = '1';
    script.addEventListener('load', () => ok());
    script.addEventListener('error', () => fail(new Error('turnstile')));
    if (!existing) document.head.append(script);
  });
}

/** Cada token sirve una sola vez: tras un intento (bueno o malo) hay que pedir otro. */
function reset() {
  emit('token', '');
  if (widgetId && turnstile()) turnstile()!.reset(widgetId);
}
defineExpose({ reset });

onMounted(async () => {
  if (!props.siteKey || !el.value) return;
  await loadScript().catch(() => undefined);
  if (!turnstile() || !el.value) return;
  widgetId = turnstile()!.render(el.value, {
    sitekey: props.siteKey,
    callback: (token: string) => emit('token', token),
    'expired-callback': () => emit('token', ''),
    'error-callback': () => emit('token', ''),
  });
});
onBeforeUnmount(() => {
  if (widgetId && turnstile()) turnstile()!.remove(widgetId);
});
</script>

<template>
  <div v-if="siteKey" ref="el" />
</template>
