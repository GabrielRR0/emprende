import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { createNominatimProvider, type MapKitConfig } from '@app/map-kit';
import type { PickerLabels } from '@app/map-kit/vue';
import { env } from '@/config/env';
import { parseCenter } from './initial-view';

/**
 * UNICO sitio donde el panel configura map-kit (estilos, vista inicial, textos i18n, geocoder). Las pantallas usan este
 * composable y los componentes que exporta `support/map-kit`; nunca importan de `@app/map-kit` directamente.
 */
export function useMapKit() {
  const { t, locale } = useI18n();

  const config = computed<MapKitConfig>(() => ({
    styleUrl: env.mapStyleUrl,
    mapTypes: { street: { url: env.mapStyleUrl, themed: true }, detail: { url: env.mapDetailStyleUrl, themed: false } },
    initialView: parseCenter(env.mapCenter),
    minZoom: 2,
    maxZoom: 18,
    labels: {
      myLocation: t('map.myLocation'),
      locationUnsupported: t('map.locationUnsupported'),
      locationDenied: t('map.locationDenied'),
      openInGoogleMaps: t('map.openGoogleMaps'),
      outOfBounds: t('map.outOfBounds'),
    },
    geocoder: createNominatimProvider({ language: locale.value }),
  }));

  const pickerLabels = computed<PickerLabels>(() => ({
    search: t('map.picker.search'),
    searchPlaceholder: t('map.picker.searchPlaceholder'),
    noResults: t('map.picker.noResults'),
    pasteLabel: t('map.picker.pasteLabel'),
    pastePlaceholder: t('map.picker.pastePlaceholder'),
    pasteApply: t('map.picker.pasteApply'),
    pasteInvalid: t('map.picker.pasteInvalid'),
    pasteShortLink: t('map.picker.pasteShortLink'),
    useMyLocation: t('map.picker.useMyLocation'),
    clear: t('map.picker.clear'),
    hint: t('map.picker.hint'),
    resolving: t('map.picker.resolving'),
  }));

  const mapTypeOptions = computed(() => [
    { id: 'street', label: t('map.types.street') },
    { id: 'detail', label: t('map.types.detail') },
  ]);

  return { config, pickerLabels, mapTypeOptions };
}
