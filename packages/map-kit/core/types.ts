/** Tipos públicos del kit. Sin dependencias: el dominio (precio, habitaciones…) viaja en `data`. */

export interface Bounds {
  swLat: number;
  swLng: number;
  neLat: number;
  neLng: number;
}

export interface MapView {
  lat: number;
  lng: number;
  zoom: number;
}

export interface ViewportInfo {
  bounds: Bounds;
  zoom: number;
  center: { lat: number; lng: number };
}

/** Un punto del mapa. `data` es del anfitrión; el kit nunca lo lee. */
export interface MapItem<T = unknown> {
  id: string;
  lat: number;
  lng: number;
  data: T;
}

export interface PointMarker<T = unknown> extends MapItem<T> {
  kind: 'point';
}

export interface ClusterMarker {
  kind: 'cluster';
  lat: number;
  lng: number;
  count: number;
  ids: string[];
}

export type MapMarker<T = unknown> = PointMarker<T> | ClusterMarker;

/** Resultado único de cualquier forma de registrar una dirección. */
export interface PlaceResult {
  lat: number;
  lng: number;
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  /** Texto completo tal como lo devuelve el proveedor. */
  label?: string;
}

export interface GeocoderProvider {
  search(query: string, signal?: AbortSignal): Promise<PlaceResult[]>;
  reverse(lat: number, lng: number, signal?: AbortSignal): Promise<PlaceResult | null>;
}

/** Textos visibles. El anfitrión los pasa ya traducidos (i18n). */
export interface Labels {
  myLocation: string;
  locationUnsupported: string;
  locationDenied: string;
  zoomIn: string;
  zoomOut: string;
  openInGoogleMaps: string;
  searchPlaceholder: string;
  noResults: string;
  clearLocation: string;
  outOfBounds: string;
}

export const DEFAULT_LABELS: Labels = {
  myLocation: 'My location',
  locationUnsupported: 'Your browser cannot locate you',
  locationDenied: 'We could not get your location. Check the browser permission.',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  openInGoogleMaps: 'Open in Google Maps',
  searchPlaceholder: 'Search an address',
  noResults: 'No results',
  clearLocation: 'Remove location',
  outOfBounds: 'This point is outside the allowed area',
};

/** `[[swLng, swLat], [neLng, neLat]]`, el formato de MapLibre. */
export type LngLatBoundsLike = [[number, number], [number, number]];

/** Un "tipo de mapa": de qué estilo base sale y cómo se pinta. */
export interface MapTypeDef {
  url: string;
  /** true = se repinta con los colores del tema (--map-*); false = se ve con los colores del estilo. */
  themed: boolean;
  /** false = sin etiquetas de texto (más limpio). Por defecto se muestran. */
  labels?: boolean;
}

export interface MapKitConfig {
  /** Estilo por defecto cuando no hay `mapTypes` o el tipo pedido no existe (siempre repintado con el tema). */
  styleUrl: string;
  /** Tipos de mapa disponibles, por id. Solo hay que listar los que el anfitrión ofrece. */
  mapTypes?: Record<string, MapTypeDef>;
  initialView: MapView;
  maxBounds?: LngLatBoundsLike;
  minZoom?: number;
  maxZoom?: number;
  labels?: Partial<Labels>;
  geocoder?: GeocoderProvider;
  /** Solo si el bundler no resuelve el worker de MapLibre por sí solo. */
  workerUrl?: string;
}
