import type { Bounds, MapItem, MapMarker } from './types';

/** Desde este zoom se muestra cada punto por separado. */
export const POINTS_FROM_ZOOM = 14;
/** Con pocos puntos no vale la pena agrupar. */
export const MAX_POINTS_WITHOUT_CLUSTER = 30;
/** Tope de ids por grupo (para no inflar el estado en zonas muy densas). */
const MAX_IDS_PER_CLUSTER = 50;

/**
 * Agrupa por cuadrícula (puro, sin DOM). `zoom` es el zoom del mapa.
 * Las filas con coordenadas no finitas se descartan: un NaN rompería la cuadrícula.
 */
export function clusterItems<T>(items: MapItem<T>[], zoom: number): MapMarker<T>[] {
  const valid = items.filter((i) => Number.isFinite(i.lat) && Number.isFinite(i.lng));
  if (zoom >= POINTS_FROM_ZOOM || valid.length <= MAX_POINTS_WITHOUT_CLUSTER) {
    return valid.map((i) => ({ kind: 'point', ...i }));
  }

  const cell = 360 / 2 ** (zoom + 1) / 6;
  const cells = new Map<string, MapItem<T>[]>();
  for (const item of valid) {
    const key = `${Math.floor(item.lat / cell)}:${Math.floor(item.lng / cell)}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(item);
    else cells.set(key, [item]);
  }

  return [...cells.values()].map((group): MapMarker<T> => {
    if (group.length === 1) return { kind: 'point', ...group[0] };
    return {
      kind: 'cluster',
      count: group.length,
      lat: group.reduce((s, p) => s + p.lat, 0) / group.length,
      lng: group.reduce((s, p) => s + p.lng, 0) / group.length,
      ids: group.length <= MAX_IDS_PER_CLUSTER ? group.map((p) => p.id) : [],
    };
  });
}

/** Clave estable para reconciliar marcadores sin recrearlos. */
export const markerKey = (m: MapMarker): string =>
  m.kind === 'point' ? `p:${m.id}` : `c:${m.lat.toFixed(4)}:${m.lng.toFixed(4)}:${m.count}`;

/** Deja solo lo que cae dentro de la caja (con margen proporcional). */
export function itemsInBounds<T>(items: MapItem<T>[], bounds: Bounds, margin = 0.25): MapItem<T>[] {
  const dLat = (bounds.neLat - bounds.swLat) * margin;
  const dLng = (bounds.neLng - bounds.swLng) * margin;
  return items.filter(
    (i) =>
      i.lat >= bounds.swLat - dLat &&
      i.lat <= bounds.neLat + dLat &&
      i.lng >= bounds.swLng - dLng &&
      i.lng <= bounds.neLng + dLng,
  );
}
