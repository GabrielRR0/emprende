<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { formatMoney, isCurrency, type CurrencyCode } from '@app/shared';
import { errorMessage } from '@/support/i18n';
import { sitesService, type Site } from '@/modules/sites';
import { useLocations } from '../composables/useLocations';
import type { Place, PlaceInput, Zone, ZoneInput } from '../services/locations.service';
import PlaceForm from './PlaceForm.vue';
import ZoneForm from './ZoneForm.vue';

const { t, locale } = useI18n();
const route = useRoute();
const siteId = String(route.params.siteId);
const data = useLocations(siteId);
const { places, zones, loading, busy, error } = data;
const site = ref<Site | null>(null);
const siteError = ref('');
/** Que se esta editando: nada, una sede nueva/existente o una zona nueva/existente. */
const editing = ref<{ kind: 'place'; item: Place | null } | { kind: 'zone'; item: Zone | null } | null>(null);

const english = computed(() => site.value?.locales.includes('en') ?? false);
const currency = computed<CurrencyCode>(() => (site.value && isCurrency(site.value.currency) ? site.value.currency : 'CLP'));
const label = (text: { es: string; en?: string }) => (locale.value === 'en' && text.en ? text.en : text.es);
const full = (limit: number | null, count: number) => limit !== null && count >= limit;

onMounted(async () => {
  try {
    site.value = await sitesService.get(siteId);
  } catch (e) {
    siteError.value = errorMessage(e);
  }
});

async function savePlace(input: PlaceInput) {
  if (editing.value?.kind === 'place' && (await data.savePlace(editing.value.item?.id ?? null, input))) editing.value = null;
}
async function saveZone(input: ZoneInput) {
  if (editing.value?.kind === 'zone' && (await data.saveZone(editing.value.item?.id ?? null, input))) editing.value = null;
}
async function remove(kind: 'place' | 'zone', id: string) {
  if (busy.value || !window.confirm(t('locations.confirmRemove'))) return;
  await (kind === 'place' ? data.removePlace(id) : data.removeZone(id));
}
</script>

<template>
  <section class="grid gap-6">
    <header class="grid gap-1">
      <RouterLink to="/" class="hint">← {{ t('shell.sites') }}</RouterLink>
      <h1 class="text-2xl font-extrabold">{{ t('locations.title') }}<span v-if="site"> · {{ site.name }}</span></h1>
    </header>
    <p v-if="siteError || error" class="alert" role="alert">{{ siteError || error }} <button class="btn btn-quiet !py-1" type="button" @click="data.load()">{{ t('common.retry') }}</button></p>
    <p v-if="loading" class="hint" role="status">{{ t('common.loading') }}</p>

    <template v-else-if="site">
      <PlaceForm v-if="editing?.kind === 'place'" :key="editing.item?.id ?? 'new-place'" :initial="editing.item" :english="english" :busy="busy" @save="savePlace" @cancel="editing = null" />
      <ZoneForm v-else-if="editing?.kind === 'zone'" :key="editing.item?.id ?? 'new-zone'" :initial="editing.item" :english="english" :currency="currency" :busy="busy" @save="saveZone" @cancel="editing = null" />

      <template v-else>
        <div class="grid gap-3">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-lg font-bold">{{ t('locations.places') }}</h2>
            <button class="btn" type="button" :disabled="full(places.limit, places.items.length)" @click="editing = { kind: 'place', item: null }">{{ t('locations.addPlace') }}</button>
          </div>
          <p v-if="places.limit !== null" class="hint">{{ t('locations.limit', { count: places.items.length, limit: places.limit }) }}</p>
          <p v-if="places.items.length === 0" class="card hint">{{ t('locations.noPlaces') }}</p>
          <ul v-else class="grid gap-3 p-0 m-0 list-none">
            <li v-for="place in places.items" :key="place.id" class="card flex flex-wrap items-center justify-between gap-3">
              <div class="grid gap-1"><strong>{{ label(place.name) }}</strong><span class="hint">{{ place.address }}</span></div>
              <div class="flex gap-2">
                <button class="btn btn-quiet" type="button" @click="editing = { kind: 'place', item: place }">{{ t('common.edit') }}</button>
                <button class="btn btn-quiet" type="button" :disabled="busy" @click="remove('place', place.id)">{{ t('common.remove') }}</button>
              </div>
            </li>
          </ul>
        </div>

        <div class="grid gap-3">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-lg font-bold">{{ t('locations.zones') }}</h2>
            <button class="btn" type="button" :disabled="full(zones.limit, zones.items.length)" @click="editing = { kind: 'zone', item: null }">{{ t('locations.addZone') }}</button>
          </div>
          <p v-if="zones.limit !== null" class="hint">{{ t('locations.limit', { count: zones.items.length, limit: zones.limit }) }}</p>
          <p v-if="zones.items.length === 0" class="card hint">{{ t('locations.noZones') }}</p>
          <ul v-else class="grid gap-3 p-0 m-0 list-none">
            <li v-for="zone in zones.items" :key="zone.id" class="card flex flex-wrap items-center justify-between gap-3">
              <div class="grid gap-1">
                <strong>{{ label(zone.name) }}<span v-if="!zone.active" class="hint"> · {{ t('locations.inactive') }}</span></strong>
                <span class="hint">{{ t('locations.zoneSummary', { radius: zone.radiusKm, fee: formatMoney(zone.fee, currency, locale === 'en' ? 'en' : 'es') }) }}</span>
              </div>
              <div class="flex gap-2">
                <button class="btn btn-quiet" type="button" @click="editing = { kind: 'zone', item: zone }">{{ t('common.edit') }}</button>
                <button class="btn btn-quiet" type="button" :disabled="busy" @click="remove('zone', zone.id)">{{ t('common.remove') }}</button>
              </div>
            </li>
          </ul>
        </div>
      </template>
    </template>
  </section>
</template>
