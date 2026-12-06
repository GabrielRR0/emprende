import type { Bounds, MapView } from './types';

/** Redondea a 0,01° (~1 km): moverse un poco no invalida la caché de peticiones. */
export const quantize = (n: number, step = 0.01): number => Math.round(n / step) * step;

export function quantizeBounds(b: Bounds, step = 0.01): Bounds {
  return {
    swLat: Math.floor(b.swLat / step) * step,
    swLng: Math.floor(b.swLng / step) * step,
    neLat: Math.ceil(b.neLat / step) * step,
    neLng: Math.ceil(b.neLng / step) * step,
  };
}

/** Amplía la caja (por defecto 25 %) para pedir un poco más de lo que se ve. */
export function expandBounds(b: Bounds, margin = 0.25): Bounds {
  const dLat = (b.neLat - b.swLat) * margin;
  const dLng = (b.neLng - b.swLng) * margin;
  return { swLat: b.swLat - dLat, swLng: b.swLng - dLng, neLat: b.neLat + dLat, neLng: b.neLng + dLng };
}

/** Clave de caché estable para un viewport (caja cuantizada + zoom entero). */
export function viewportKey(b: Bounds, zoom: number): string {
  const q = quantizeBounds(b);
  return [q.swLat, q.swLng, q.neLat, q.neLng].map((n) => n.toFixed(2)).join(',') + `@${Math.round(zoom)}`;
}

/** Vista -> `c=lat,lng&z=zoom` para URL compartible. */
export function encodeView(v: MapView): string {
  return `c=${v.lat.toFixed(4)},${v.lng.toFixed(4)}&z=${v.zoom.toFixed(1)}`;
}

/** Inverso de `encodeView`; devuelve null si falta o es inválido (nunca lanza). */
export function decodeView(params: { c?: unknown; z?: unknown }): MapView | null {
  const c = typeof params.c === 'string' ? params.c.split(',') : [];
  const lat = Number(c[0]);
  const lng = Number(c[1]);
  const zoom = Number(params.z);
  if (c.length !== 2 || c[0].trim() === '' || c[1].trim() === '') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(zoom)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || zoom < 0 || zoom > 24) return null;
  return { lat, lng, zoom };
}

/** Debounce con `cancel` (para limpiar al desmontar). */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const wrapped = (...args: A) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.cancel = () => {
    if (t) clearTimeout(t);
    t = undefined;
  };
  return wrapped;
}

export const isInside = (lat: number, lng: number, bounds?: [[number, number], [number, number]]): boolean =>
  !bounds || (lng >= bounds[0][0] && lng <= bounds[1][0] && lat >= bounds[0][1] && lat <= bounds[1][1]);
