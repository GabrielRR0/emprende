<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOCATION_LIMITS } from '@app/shared';
import LocalizedField from '@/ui/LocalizedField.vue';
import { MapKitPicker, useMapKit, type PlaceResult } from '@/support/map-kit';
import type { Place, PlaceInput } from '../services/locations.service';

const props = defineProps<{ initial: Place | null; english: boolean; busy: boolean }>();
const emit = defineEmits<{ save: [input: PlaceInput]; cancel: [] }>();
const { t } = useI18n();
const { config, pickerLabels } = useMapKit();

const form = reactive({
  name: props.initial?.name ?? { es: '' },
  address: props.initial?.address ?? '',
  hours: props.initial?.hours ?? { es: '' },
  phone: props.initial?.phone ?? '',
  point: { lat: props.initial?.lat ?? (null as number | null), lng: props.initial?.lng ?? (null as number | null) },
});
/** El selector esta buscando una direccion: no se guarda hasta que termine (si no, se guardaria el punto anterior). */
const pickerBusy = ref(false);
const hasPoint = () => form.point.lat !== null && form.point.lng !== null;

/** Al elegir un punto con direccion, se completa el campo si la persona aun no escribio una. */
function onChange(place: PlaceResult | null) {
  if (place?.label && !form.address.trim()) form.address = place.label.slice(0, LOCATION_LIMITS.addressMax);
}

function submit() {
  if (props.busy || pickerBusy.value || !hasPoint()) return;
  emit('save', {
    name: form.name,
    address: form.address.trim(),
    lat: form.point.lat!,
    lng: form.point.lng!,
    hours: form.hours.es.trim() ? form.hours : null,
    phone: form.phone.trim() || null,
  });
}
</script>

<template>
  <form class="card grid gap-4" @submit.prevent="submit">
    <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
      <LocalizedField v-model="form.name" :label="t('locations.name')" :english="english" :maxlength="LOCATION_LIMITS.nameMax" required />
      <label class="field">{{ t('locations.address') }}<input v-model="form.address" class="input" required minlength="3" :maxlength="LOCATION_LIMITS.addressMax" autocomplete="street-address" /></label>
      <div class="grid gap-1">
        <span class="field">{{ t('locations.point') }}</span>
        <MapKitPicker v-model="form.point" :config="config" :labels="pickerLabels" :disabled="busy" @change="onChange" @update:busy="(value: boolean) => (pickerBusy = value)" />
        <p v-if="!hasPoint()" class="hint">{{ t('locations.pointRequired') }}</p>
      </div>
      <LocalizedField v-model="form.hours" :label="t('locations.hours')" :english="english" :maxlength="LOCATION_LIMITS.hoursMax" />
      <label class="field">{{ t('locations.phone') }} ({{ t('common.optional') }})<input v-model="form.phone" class="input" type="tel" maxlength="20" autocomplete="tel" /></label>
      <div class="flex justify-end gap-3">
        <button class="btn btn-quiet" type="button" @click="emit('cancel')">{{ t('common.cancel') }}</button>
        <button class="btn" type="submit" :disabled="busy || pickerBusy || !hasPoint()">{{ t('common.save') }}</button>
      </div>
    </fieldset>
  </form>
</template>
