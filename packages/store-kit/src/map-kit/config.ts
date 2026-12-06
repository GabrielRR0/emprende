import { createNominatimProvider, type MapKitConfig } from '@app/map-kit';
import type { PickerLabels } from '@app/map-kit/vue';
import type { Locale } from '@app/shared';
import { tr } from '../i18n';

/** Estilos de OpenFreeMap (sin clave): los mismos que usa el panel y proyectoAlquiler. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_CENTER = { lat: -33.45, lng: -70.66 };

/**
 * UNICO sitio donde store-kit configura map-kit. `center` es donde abrir el mapa (la primera zona de entrega del sitio);
 * sin el, un punto por defecto. Las islas no leen el entorno: los estilos son publicos y fijos.
 */
export function storeMapConfig(locale: Locale, center: { lat: number; lng: number } | null): MapKitConfig {
  return {
    styleUrl: MAP_STYLE_URL,
    mapTypes: { street: { url: MAP_STYLE_URL, themed: true } },
    initialView: { ...(center ?? FALLBACK_CENTER), zoom: center ? 13 : 10 },
    minZoom: 2,
    maxZoom: 18,
    labels: {
      myLocation: tr(locale, 'map.myLocation'),
      locationUnsupported: tr(locale, 'map.locationUnsupported'),
      locationDenied: tr(locale, 'map.locationDenied'),
      openInGoogleMaps: tr(locale, 'map.openGoogleMaps'),
      outOfBounds: tr(locale, 'map.outOfBounds'),
    },
    geocoder: createNominatimProvider({ language: locale }),
  };
}

export function storePickerLabels(locale: Locale): PickerLabels {
  return {
    search: tr(locale, 'map.picker.search'),
    searchPlaceholder: tr(locale, 'map.picker.searchPlaceholder'),
    noResults: tr(locale, 'map.picker.noResults'),
    pasteLabel: tr(locale, 'map.picker.pasteLabel'),
    pastePlaceholder: tr(locale, 'map.picker.pastePlaceholder'),
    pasteApply: tr(locale, 'map.picker.pasteApply'),
    pasteInvalid: tr(locale, 'map.picker.pasteInvalid'),
    pasteShortLink: tr(locale, 'map.picker.pasteShortLink'),
    useMyLocation: tr(locale, 'map.picker.useMyLocation'),
    clear: tr(locale, 'map.picker.clear'),
    hint: tr(locale, 'map.picker.hint'),
    resolving: tr(locale, 'map.picker.resolving'),
  };
}
