/**
 * API pública de map-kit. El resto del proyecto importa SOLO desde aquí (o desde `/vue`),
 * nunca desde `core/*`: así se puede cambiar el interior sin tocar a quien usa el mapa.
 *
 * Nada de este archivo importa `maplibre-gl` de forma estática: la librería se descarga
 * recién cuando se crea un mapa (ver core/engine/maplibre.ts).
 */
export { createMap } from './core/createMap';
export type { MapController, MapOptions } from './core/createMap';
export { createPicker } from './core/picker';
export type { Picker, PickerOptions, PickerSource, TextResult } from './core/picker';
export { createNominatimProvider, parseLocationInput, isShortMapsLink } from './core/geocoder';
export type { NominatimOptions } from './core/geocoder';
export { clusterItems, itemsInBounds, markerKey } from './core/clusters';
export { decodeView, encodeView, debounce, expandBounds, quantizeBounds, viewportKey, isInside } from './core/viewport';
export { DEFAULT_LABELS } from './core/types';
export type { MapColors } from './core/style';
export type {
  Bounds,
  ClusterMarker,
  GeocoderProvider,
  Labels,
  LngLatBoundsLike,
  MapItem,
  MapKitConfig,
  MapTypeDef,
  MapMarker,
  MapView,
  PlaceResult,
  PointMarker,
  ViewportInfo,
} from './core/types';
