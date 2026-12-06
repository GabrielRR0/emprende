import { isShortMapsLink, parseLocationInput } from './geocoder';
import type { MapController } from './createMap';
import { isInside } from './viewport';
import { DEFAULT_LABELS } from './types';
import type { GeocoderProvider, Labels, LngLatBoundsLike, PlaceResult } from './types';

export type PickerSource = 'search' | 'map' | 'text' | 'gps' | 'manual';
export type TextResult = 'ok' | 'invalid' | 'short-link' | 'out-of-bounds';

export interface PickerOptions {
  controller: MapController<unknown>;
  geocoder?: GeocoderProvider;
  maxBounds?: LngLatBoundsLike;
  labels?: Partial<Labels>;
  /** Ubicación ya guardada (se muestra con su pin). */
  initial?: { lat: number; lng: number } | null;
  /** Cada cambio del resultado. `place` es null al quitar la ubicación. */
  onChange: (place: PlaceResult | null, source: PickerSource) => void;
  /** true mientras se resuelve una dirección: el formulario bloquea "Guardar". */
  onBusy?: (busy: boolean) => void;
  onNotice?: (message: string) => void;
}

export interface Picker {
  /** Fija un punto (clic, arrastre, coordenadas) y completa la dirección por geocodificación inversa. */
  setPoint(lat: number, lng: number, source?: PickerSource): Promise<boolean>;
  /** Elige un resultado de la búsqueda (ya trae dirección, no hace falta invertir). */
  choose(place: PlaceResult): boolean;
  /** Pegar enlace de Google Maps o "lat, lng". */
  applyText(raw: string): Promise<TextResult>;
  search(query: string): Promise<PlaceResult[]>;
  /** Escribió ciudad/calle a mano: ubicar el punto por geocodificación directa. */
  locateFromAddress(query: string): Promise<boolean>;
  useMyLocation(): Promise<boolean>;
  clear(): void;
  destroy(): void;
}

const isNull = (lat: number, lng: number) => lat === 0 && lng === 0;

export function createPicker(o: PickerOptions): Picker {
  const labels: Labels = { ...DEFAULT_LABELS, ...o.labels };
  let seq = 0; // cada operación nueva invalida las anteriores (respuestas tardías)
  let abort: AbortController | null = null;
  let destroyed = false;

  const begin = () => {
    abort?.abort();
    abort = new AbortController();
    return { id: ++seq, signal: abort.signal };
  };
  const stale = (id: number) => destroyed || id !== seq;
  const busy = (v: boolean) => o.onBusy?.(v);

  const allowed = (lat: number, lng: number): boolean => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || isNull(lat, lng)) return false;
    if (!isInside(lat, lng, o.maxBounds)) {
      o.onNotice?.(labels.outOfBounds);
      return false;
    }
    return true;
  };

  const place = (p: PlaceResult, source: PickerSource, fly = true) => {
    o.controller.setPin({ lat: p.lat, lng: p.lng }, (la, ln) => void api.setPoint(la, ln, 'map'));
    if (fly) o.controller.flyTo({ lat: p.lat, lng: p.lng, zoom: Math.max(o.controller.getView()?.zoom ?? 0, 16) });
    o.onChange(p, source);
  };

  const api: Picker = {
    async setPoint(lat, lng, source = 'map') {
      if (!allowed(lat, lng)) return false;
      const { id, signal } = begin();
      // El punto se muestra ya; la dirección llega después y solo si sigue vigente.
      place({ lat, lng }, source, source !== 'map');
      if (!o.geocoder) {
        busy(false);
        return true;
      }
      busy(true);
      try {
        const found = await o.geocoder.reverse(lat, lng, signal);
        if (stale(id)) return false;
        if (found) o.onChange({ ...found, lat, lng }, source); // el punto elegido manda, no el del proveedor
      } catch {
        /* sin red o abortado: queda el punto sin dirección, editable a mano */
      } finally {
        if (!stale(id)) busy(false);
      }
      return true;
    },

    choose(p) {
      if (!allowed(p.lat, p.lng)) return false;
      begin(); // invalida un reverse pendiente de un clic anterior
      busy(false);
      place(p, 'search');
      return true;
    },

    async applyText(raw) {
      if (isShortMapsLink(raw)) return 'short-link';
      const parsed = parseLocationInput(raw);
      if (!parsed) return 'invalid';
      if (!allowed(parsed.lat, parsed.lng)) return 'out-of-bounds';
      await api.setPoint(parsed.lat, parsed.lng, 'text');
      return 'ok';
    },

    async search(query) {
      if (!o.geocoder) return [];
      const { id, signal } = begin();
      busy(true);
      try {
        const list = await o.geocoder.search(query, signal);
        return stale(id) ? [] : list.filter((r) => isInside(r.lat, r.lng, o.maxBounds));
      } catch {
        return [];
      } finally {
        if (!stale(id)) busy(false);
      }
    },

    async locateFromAddress(query) {
      const [first] = await api.search(query);
      if (!first) return false;
      return api.choose(first);
    },

    useMyLocation() {
      return new Promise<boolean>((resolve) => {
        if (!navigator.geolocation) {
          o.onNotice?.(labels.locationUnsupported);
          return resolve(false);
        }
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => resolve(api.setPoint(coords.latitude, coords.longitude, 'gps')),
          () => {
            o.onNotice?.(labels.locationDenied);
            resolve(false);
          },
          { enableHighAccuracy: true, timeout: 8000 },
        );
      });
    },

    clear() {
      begin();
      busy(false);
      o.controller.setPin(null);
      o.onChange(null, 'manual');
    },

    destroy() {
      destroyed = true;
      abort?.abort();
    },
  };

  if (o.initial && !isNull(o.initial.lat, o.initial.lng) && Number.isFinite(o.initial.lat) && Number.isFinite(o.initial.lng)) {
    o.controller.setPin(o.initial, (la, ln) => void api.setPoint(la, ln, 'map'));
  }
  return api;
}
