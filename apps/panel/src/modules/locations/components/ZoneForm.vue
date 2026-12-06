<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOCATION_LIMITS, type CurrencyCode } from '@app/shared';
import { fromMinorUnits, toMinorUnits } from '@/lib/money';
import LocalizedField from '@/ui/LocalizedField.vue';
import { MapKitPicker, useMapKit } from '@/support/map-kit';
import type { Zone, ZoneInput } from '../services/locations.service';

const props = defineProps<{ initial: Zone | null; english: boolean; currency: CurrencyCode; busy: boolean }>();
const emit = defineEmits<{ save: [input: ZoneInput]; cancel: [] }>();
const { t } = useI18n();
const { config, pickerLabels } = useMapKit();

const form = reactive({
  name: props.initial?.name ?? { es: '' },
  eta: props.initial?.eta ?? { es: '' },
  radiusKm: props.initial?.radiusKm ?? 3,
  fee: props.initial ? fromMinorUnits(props.initial.fee, props.currency) : '',
  active: props.initial?.active ?? true,
  point: { lat: props.initial?.lat ?? (null as number | null), lng: props.initial?.lng ?? (null as number | null) },
});
const pickerBusy = ref(false);
const hasPoint = () => form.point.lat !== null && form.point.lng !== null;
const fee = computed(() => toMinorUnits(form.fee, props.currency));
const radiusOk = computed(() => Number.isFinite(form.radiusKm) && form.radiusKm >= LOCATION_LIMITS.radiusMinKm && form.radiusKm <= LOCATION_LIMITS.radiusMaxKm);
const valid = computed(() => hasPoint() && fee.value !== null && radiusOk.value && form.name.es.trim().length > 0);

function submit() {
  if (props.busy || pickerBusy.value || !valid.value) return;
  emit('save', {
    name: form.name,
    lat: form.point.lat!,
    lng: form.point.lng!,
    radiusKm: Number(form.radiusKm),
    fee: fee.value!,
    eta: form.eta.es.trim() ? form.eta : null,
    active: form.active,
  });
}
</script>

<template>
  <form class="card grid gap-4" @submit.prevent="submit">
    <fieldset class="grid gap-4 border-0 p-0 m-0" :disabled="busy">
      <LocalizedField v-model="form.name" :label="t('locations.zoneName')" :english="english" :maxlength="LOCATION_LIMITS.nameMax" required />
      <div class="grid gap-1">
        <span class="field">{{ t('locations.zoneCenter') }}</span>
        <MapKitPicker v-model="form.point" :config="config" :labels="pickerLabels" :disabled="busy" @update:busy="(value: boolean) => (pickerBusy = value)" />
        <p v-if="!hasPoint()" class="hint">{{ t('locations.pointRequired') }}</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field">{{ t('locations.radius') }}
          <input v-model.number="form.radiusKm" class="input" type="number" step="0.1" :min="LOCATION_LIMITS.radiusMinKm" :max="LOCATION_LIMITS.radiusMaxKm" required />
          <span v-if="!radiusOk" class="hint">{{ t('locations.radiusRange', { min: LOCATION_LIMITS.radiusMinKm, max: LOCATION_LIMITS.radiusMaxKm }) }}</span>
        </label>
        <label class="field">{{ t('locations.fee', { currency }) }}
          <input v-model="form.fee" class="input" inputmode="decimal" required />
          <span v-if="form.fee && fee === null" class="hint">{{ t('locations.feeInvalid') }}</span>
        </label>
      </div>
      <LocalizedField v-model="form.eta" :label="t('locations.eta')" :english="english" :maxlength="LOCATION_LIMITS.etaMax" />
      <label class="field flex items-center gap-2"><input v-model="form.active" type="checkbox" /> {{ t('locations.active') }}</label>
      <div class="flex justify-end gap-3">
        <button class="btn btn-quiet" type="button" @click="emit('cancel')">{{ t('common.cancel') }}</button>
        <button class="btn" type="submit" :disabled="busy || pickerBusy || !valid">{{ t('common.save') }}</button>
      </div>
    </fieldset>
  </form>
</template>
