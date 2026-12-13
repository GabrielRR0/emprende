<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { ordersService } from '@/modules/orders';
import { currentSite } from '@/support/current-site';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '../services/sites.service';

/**
 * Un solo lugar para administrar un sitio: su nombre y estado arriba y, debajo, las pestanas (textos, plantilla, sedes).
 * La respuesta de una carga vieja no pisa a la nueva si se cambia de sitio.
 */
const { t } = useI18n();
const route = useRoute();
const site = ref<Site | null>(null);
const error = ref('');
let sequence = 0;
let alive = true;

async function load(siteId: string) {
  const mine = ++sequence;
  site.value = null;
  currentSite.value = null;
  error.value = '';
  try {
    const found = await sitesService.get(siteId);
    if (alive && mine === sequence) {
      site.value = found;
      currentSite.value = { id: found.id, name: found.name, published: found.status === 'PUBLISHED' && !found.suspended, pending: null };
      void loadPending(found.id, mine);
    }
  } catch (e) {
    if (alive && mine === sequence) error.value = errorMessage(e);
  }
}
/** Pedidos por responder para la insignia del menu; si falla, solo no se muestra el numero. */
async function loadPending(siteId: string, mine: number) {
  try {
    const list = await ordersService.list(siteId, 'PENDING');
    if (alive && mine === sequence && currentSite.value?.id === siteId) currentSite.value = { ...currentSite.value, pending: list.items.length };
  } catch {
    /* sin numero */
  }
}
const idOf = () => String(route.params.siteId);
onMounted(() => load(idOf()));
watch(() => route.params.siteId, (next) => typeof next === 'string' && load(next));
onBeforeUnmount(() => {
  alive = false;
  currentSite.value = null;
});
// Arriba, lo que se usa a diario; la configuracion del sitio (textos, plantilla, sedes, idiomas) va junta bajo "Ajustes del sitio".
const mainTabs = [
  { to: 'summary', label: 'workspace.home' },
  { to: 'products', label: 'workspace.products' },
  { to: 'orders', label: 'workspace.orders' },
  { to: 'clients', label: 'workspace.clients' },
  { to: 'payments', label: 'workspace.payments' },
  { to: 'plan', label: 'workspace.plan' },
] as const;
const settingsTabs = [
  { to: 'content', label: 'workspace.content' },
  { to: 'template', label: 'workspace.template' },
  { to: 'locations', label: 'workspace.locations' },
  { to: 'settings', label: 'workspace.settings' },
] as const;
const inSettings = computed(() => settingsTabs.some((tab) => tab.to === route.name));
</script>

<template>
  <section class="grid gap-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="grid gap-1">
        <RouterLink to="/" class="hint">← {{ t('shell.sites') }}</RouterLink>
        <div class="flex items-center gap-3 flex-wrap">
          <h1 class="text-2xl font-extrabold">{{ site?.name ?? '…' }}</h1>
          <span v-if="site" class="chip" :class="site.suspended ? '' : site.status === 'PUBLISHED' ? 'chip-ok' : ''">● {{ site.suspended ? t('sites.suspended') : site.status === 'PUBLISHED' ? t('sites.published') : t('sites.draft') }}</span>
        </div>
        <span v-if="site" class="hint">{{ site.url.replace(/^https?:\/\//, '') }}</span>
      </div>
      <a v-if="site && site.status === 'PUBLISHED' && !site.suspended" class="btn btn-quiet" :href="site.url" target="_blank" rel="noopener noreferrer">{{ t('sites.open') }} ↗</a>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }} <button class="btn btn-quiet !py-1" type="button" @click="load(idOf())">{{ t('common.retry') }}</button></p>
    <nav class="ws-bar flex gap-1 p-1.5 rounded-2xl self-start flex-wrap" style="background: var(--fill)" :aria-label="t('workspace.label')">
      <RouterLink v-for="tab in mainTabs" :key="tab.to" :to="{ name: tab.to, params: { siteId: idOf() } }" class="ws-tab" active-class="on">{{ t(tab.label) }}</RouterLink>
      <RouterLink :to="{ name: 'content', params: { siteId: idOf() } }" class="ws-tab" :class="{ on: inSettings }" :aria-current="inSettings ? 'page' : undefined">⚙ {{ t('workspace.siteSettings') }}</RouterLink>
    </nav>
    <nav v-if="inSettings" class="flex gap-2 flex-wrap items-center" :aria-label="t('workspace.settingsLabel')">
      <RouterLink v-for="tab in settingsTabs" :key="tab.to" :to="{ name: tab.to, params: { siteId: idOf() } }" class="btn !min-h-9" :class="{ 'btn-quiet': route.name !== tab.to }" :aria-current="route.name === tab.to ? 'page' : undefined">{{ t(tab.label) }}</RouterLink>
    </nav>
    <RouterView />
  </section>
</template>
