import { clusterItems, itemsInBounds, markerKey } from './clusters';
import { hasWebGL, loadEngine } from './engine/maplibre';
import type { GlMap, GlMarker, Library } from './engine/maplibre';
import { blankStyle, loadBaseStyle, readMapColors, themedStyle, withoutLabels } from './style';
import type { MapColors } from './style';
import { DEFAULT_LABELS } from './types';
import type { ClusterMarker, Labels, MapItem, MapKitConfig, MapMarker, MapView, ViewportInfo } from './types';

export interface MapOptions<T = unknown> {
  config: MapKitConfig;
  container: HTMLElement;
  items?: MapItem<T>[];
  selectedId?: string | null;
  dark?: boolean;
  /** Tipo de mapa (id de `config.mapTypes`). Si no existe, se usa `config.styleUrl`. */
  mapType?: string;
  /** Colores que mandan sobre las variables CSS (--map-*): vista previa de un estilo sin aplicarlo al sitio. */
  colors?: Partial<MapColors>;
  /** Agrupar puntos cercanos (por defecto sí). */
  cluster?: boolean;
  /** En móvil evita que el mapa atrape el scroll de la página (ctrl/dos dedos para mover). */
  cooperativeGestures?: boolean;
  /** Dibuja un punto del dominio. Debe devolver un elemento nuevo; el kit lo monta y lo reemplaza. */
  renderPin?: (item: MapItem<T>, state: { selected: boolean }) => HTMLElement;
  /** Ficha flotante anclada a un punto (ver `setPopup`). */
  renderPopup?: (item: MapItem<T>) => HTMLElement;
  onSelect?: (id: string | null) => void;
  onViewport?: (info: ViewportInfo) => void;
  /** Clic en el mapa vacío (el selector de dirección lo usa para poner el pin). */
  onMapClick?: (lat: number, lng: number) => void;
  onStatus?: (status: 'ready' | 'offline' | 'unsupported') => void;
  /** Avisos para el usuario (ubicación denegada…), ya con el texto de `labels`. */
  onNotice?: (message: string) => void;
}

export interface MapController<T = unknown> {
  /** Resuelve cuando el mapa está listo (o falla); nunca rechaza. */
  readonly ready: Promise<boolean>;
  setItems(items: MapItem<T>[]): void;
  setSelected(id: string | null): void;
  /** `null` quita la ficha. */
  setPopup(id: string | null): void;
  setMode(mode: { dark?: boolean; mapType?: string; colors?: Partial<MapColors> }): void;
  /** Pin arrastrable único (selector de dirección). `null` lo quita. */
  setPin(pos: { lat: number; lng: number } | null, onMove?: (lat: number, lng: number) => void): void;
  flyTo(view: Partial<MapView> & { lat: number; lng: number }, offset?: [number, number]): void;
  zoomIn(): void;
  zoomOut(): void;
  locate(): void;
  getView(): MapView | null;
  resize(): void;
  destroy(): void;
}

interface Record_ {
  marker: GlMarker;
  host: HTMLDivElement;
  selected: boolean;
}

function host(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'mk-host';
  return el;
}

function defaultPin(selected: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = 'mk-dot' + (selected ? ' is-selected' : '');
  return el;
}

function clusterEl(m: ClusterMarker): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'mk-cluster';
  el.textContent = String(m.count);
  return el;
}

/**
 * Mapa sin framework. Se crea al instante y se inicializa solo (carga MapLibre bajo demanda).
 * Toda la API es imperativa: los adaptadores (Vue/React) solo la envuelven.
 */
export function createMap<T = unknown>(opts: MapOptions<T>): MapController<T> {
  const labels: Labels = { ...DEFAULT_LABELS, ...opts.config.labels };
  const state = {
    items: opts.items ?? [],
    selectedId: opts.selectedId ?? null,
    popupId: null as string | null,
    dark: opts.dark ?? false,
    mapType: opts.mapType ?? '',
    colors: opts.colors as Partial<MapColors> | undefined,
    pin: null as { lat: number; lng: number } | null,
    onPinMove: undefined as ((lat: number, lng: number) => void) | undefined,
  };

  let destroyed = false;
  let lib: Library | null = null;
  let map: GlMap | null = null;
  let observer: ResizeObserver | null = null;
  let styleSeq = 0;
  const records = new Map<string, Record_>();
  let popupRec: { marker: GlMarker; id: string } | null = null;
  let pinMarker: GlMarker | null = null;
  let meMarker: GlMarker | null = null;

  const byId = () => new Map(state.items.map((i) => [i.id, i]));

  // ---------- estilo ----------
  async function styleFor(mapType: string) {
    const def = opts.config.mapTypes?.[mapType];
    const url = def?.url ?? opts.config.styleUrl;
    const base = await loadBaseStyle(url);
    const colors = { ...readMapColors(), ...state.colors };
    if (!base) {
      opts.onStatus?.('offline');
      return blankStyle(colors);
    }
    opts.onStatus?.('ready');
    let style = def && !def.themed ? base : themedStyle(base, colors);
    if (def?.labels === false) style = withoutLabels(style);
    return style;
  }

  // ---------- marcadores ----------
  function renderRecord(key: string, m: MapMarker<T>, rec: Record_) {
    rec.host.replaceChildren(
      m.kind === 'point'
        ? (opts.renderPin?.(m, { selected: rec.selected }) ?? defaultPin(rec.selected))
        : clusterEl(m),
    );
    rec.host.style.zIndex = rec.selected ? '6' : '';
    rec.host.dataset.key = key;
  }

  function syncMarkers() {
    if (!map || !lib || destroyed) return;
    const b = map.getBounds();
    const bounds = { swLat: b.getSouth(), swLng: b.getWest(), neLat: b.getNorth(), neLng: b.getEast() };
    const visible = opts.cluster === false ? state.items : itemsInBounds(state.items, bounds);
    const markers = opts.cluster === false
      ? visible.map((i): MapMarker<T> => ({ kind: 'point', ...i }))
      : clusterItems(visible, map.getZoom());
    const wanted = new Map(markers.map((m) => [markerKey(m), m]));

    for (const [key, rec] of records) {
      if (!wanted.has(key)) {
        rec.marker.remove();
        records.delete(key);
      }
    }
    for (const [key, m] of wanted) {
      const selected = m.kind === 'point' && m.id === state.selectedId;
      const existing = records.get(key);
      if (existing) {
        if (existing.selected !== selected) {
          existing.selected = selected;
          renderRecord(key, m, existing);
        }
        continue;
      }
      const h = host();
      const rec: Record_ = { marker: new lib.Marker({ element: h, anchor: 'center' }).setLngLat([m.lng, m.lat]).addTo(map), host: h, selected };
      renderRecord(key, m, rec);
      h.addEventListener('click', (e) => {
        e.stopPropagation(); // que no cuente como clic en el mapa vacío
        if (m.kind === 'cluster') {
          map?.easeTo({ center: [m.lng, m.lat], zoom: Math.min(map.getZoom() + 2.2, 17.5), duration: 600 });
        } else {
          opts.onSelect?.(m.id);
        }
      });
      records.set(key, rec);
    }
  }

  function syncPopup() {
    if (!map || !lib || destroyed) return;
    const item = state.popupId ? byId().get(state.popupId) : undefined;
    if (!item || !opts.renderPopup) {
      popupRec?.marker.remove();
      popupRec = null;
      return;
    }
    const el = host();
    el.style.zIndex = '10';
    el.append(opts.renderPopup(item));
    el.addEventListener('click', (e) => e.stopPropagation());
    if (popupRec) {
      if (popupRec.id === item.id) {
        popupRec.marker.setLngLat([item.lng, item.lat]);
        return;
      }
      popupRec.marker.remove();
    }
    popupRec = { marker: new lib.Marker({ element: el, anchor: 'center' }).setLngLat([item.lng, item.lat]).addTo(map), id: item.id };
  }

  function syncPin() {
    if (!map || !lib || destroyed) return;
    if (!state.pin) {
      pinMarker?.remove();
      pinMarker = null;
      return;
    }
    if (!pinMarker) {
      const el = document.createElement('span');
      el.className = 'mk-picker';
      el.setAttribute('role', 'img');
      pinMarker = new lib.Marker({ element: el, draggable: true, anchor: 'bottom' })
        .setLngLat([state.pin.lng, state.pin.lat])
        .addTo(map);
      pinMarker.on('dragend', () => {
        const p = pinMarker?.getLngLat();
        if (p) state.onPinMove?.(p.lat, p.lng);
      });
    } else {
      pinMarker.setLngLat([state.pin.lng, state.pin.lat]);
    }
  }

  function emitViewport() {
    if (!map) return;
    const b = map.getBounds();
    const c = map.getCenter();
    opts.onViewport?.({
      bounds: { swLat: b.getSouth(), swLng: b.getWest(), neLat: b.getNorth(), neLng: b.getEast() },
      zoom: map.getZoom(),
      center: { lat: c.lat, lng: c.lng },
    });
  }

  // ---------- arranque (asíncrono) ----------
  const ready = (async (): Promise<boolean> => {
    if (!hasWebGL()) {
      opts.onStatus?.('unsupported');
      return false;
    }
    try {
      const [engine, firstStyle] = await Promise.all([loadEngine(opts.config.workerUrl), styleFor(state.mapType)]);
      if (destroyed) return false;
      lib = engine;
      const v = opts.config.initialView;
      const m = new engine.Map({
        container: opts.container,
        style: firstStyle,
        center: [v.lng, v.lat],
        zoom: v.zoom,
        minZoom: opts.config.minZoom ?? 2,
        maxZoom: opts.config.maxZoom ?? 18,
        maxBounds: opts.config.maxBounds,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: opts.cooperativeGestures ?? false,
      });
      m.touchZoomRotate.disableRotation();
      m.addControl(new engine.AttributionControl({ compact: true }), 'top-left');
      m.on('moveend', () => {
        syncMarkers();
        emitViewport();
      });
      m.on('click', (e) => {
        opts.onSelect?.(null);
        opts.onMapClick?.(e.lngLat.lat, e.lngLat.lng);
      });
      observer = new ResizeObserver(() => map?.resize());
      observer.observe(opts.container);
      await new Promise<void>((resolve) => m.once('load', () => resolve()));
      if (destroyed) {
        m.remove();
        return false;
      }
      map = m;
      syncMarkers();
      syncPopup();
      syncPin();
      emitViewport();
      return true;
    } catch {
      if (!destroyed) opts.onStatus?.('offline');
      return false;
    }
  })();

  return {
    ready,
    setItems(items) {
      state.items = items;
      syncMarkers();
      syncPopup();
    },
    setSelected(id) {
      state.selectedId = id;
      syncMarkers();
    },
    setPopup(id) {
      state.popupId = id;
      syncPopup();
    },
    setMode(mode) {
      const dark = mode.dark ?? state.dark;
      const mapType = mode.mapType ?? state.mapType;
      const colors = mode.colors ?? state.colors;
      if (dark === state.dark && mapType === state.mapType && JSON.stringify(colors) === JSON.stringify(state.colors)) return;
      state.dark = dark;
      state.mapType = mapType;
      state.colors = colors;
      const seq = ++styleSeq;
      // Un cambio tardío no debe pisar uno más nuevo.
      void styleFor(mapType).then((next) => {
        if (!destroyed && map && seq === styleSeq) map.setStyle(next);
      });
    },
    setPin(pos, onMove) {
      state.pin = pos;
      state.onPinMove = onMove;
      syncPin();
    },
    flyTo(view, offset) {
      map?.flyTo({
        center: [view.lng, view.lat],
        zoom: view.zoom ?? map.getZoom(),
        offset: offset ?? [0, 0],
        speed: 1.4,
        essential: true,
      });
    },
    zoomIn: () => void map?.zoomIn({ duration: 250 }),
    zoomOut: () => void map?.zoomOut({ duration: 250 }),
    locate() {
      if (!navigator.geolocation) return opts.onNotice?.(labels.locationUnsupported);
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!map || !lib || destroyed) return;
          if (!meMarker) {
            const el = document.createElement('span');
            el.className = 'mk-me';
            el.setAttribute('aria-label', labels.myLocation);
            meMarker = new lib.Marker({ element: el }).setLngLat([coords.longitude, coords.latitude]).addTo(map);
          } else meMarker.setLngLat([coords.longitude, coords.latitude]);
          map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 14.5, essential: true });
        },
        () => opts.onNotice?.(labels.locationDenied),
        { enableHighAccuracy: true, timeout: 8000 },
      );
    },
    getView() {
      if (!map) return null;
      const c = map.getCenter();
      return { lat: c.lat, lng: c.lng, zoom: map.getZoom() };
    },
    resize: () => void map?.resize(),
    destroy() {
      destroyed = true;
      observer?.disconnect();
      records.forEach((r) => r.marker.remove());
      records.clear();
      popupRec?.marker.remove();
      pinMarker?.remove();
      meMarker?.remove();
      map?.remove();
      map = null;
    },
  };
}
