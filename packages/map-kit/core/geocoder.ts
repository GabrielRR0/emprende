import type { GeocoderProvider, PlaceResult } from './types';

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Entiende lo que un admin pega: "10.5, -66.9", "10.5 -66.9", enlace largo de Google Maps
 * (`@lat,lng`, `!3dLAT!4dLNG`, `?q=lat,lng`, `ll=`). Puro y sin red; nunca lanza.
 * Devuelve null si no hay coordenadas válidas, o (0,0), que es el "vacío" histórico del formulario.
 * Los enlaces cortos (maps.app.goo.gl) no llevan coordenadas: hay que resolverlos en el servidor.
 */
export function parseLocationInput(raw: string): { lat: number; lng: number } | null {
  const text = (raw ?? '').trim();
  if (!text) return null;

  const decoded = (() => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  })();

  const patterns: RegExp[] = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // el punto real del lugar marcado
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|center)=(-?\d+(?:\.\d+)?)[, +](-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];
  for (const re of patterns) {
    const m = decoded.match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (inRange(lat, lng) && !(lat === 0 && lng === 0)) return { lat, lng };
  }
  return null;
}

/** ¿Parece un enlace corto de Google Maps (necesita resolverse en el servidor)? */
export const isShortMapsLink = (raw: string): boolean =>
  /^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test((raw ?? '').trim());

interface NominatimItem {
  lat: string;
  lon: string;
  display_name?: string;
  address?: Record<string, string>;
}

function fromNominatim(item: NominatimItem): PlaceResult | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!inRange(lat, lng)) return null;
  const a = item.address ?? {};
  const street = [a.road, a.house_number].filter(Boolean).join(' ') || undefined;
  return {
    lat,
    lng,
    street,
    city: a.city || a.town || a.village || a.municipality || a.county,
    state: a.state || a.region,
    country: a.country,
    label: item.display_name,
  };
}

export interface NominatimOptions {
  baseUrl?: string;
  /** Códigos ISO separados por coma para acotar la búsqueda (p. ej. "ve,cz"). */
  countryCodes?: string;
  language?: string;
  limit?: number;
}

/** Proveedor gratuito (OpenStreetMap). Respeta su política: sin ráfagas, usar con debounce. */
export function createNominatimProvider(opts: NominatimOptions = {}): GeocoderProvider {
  const base = (opts.baseUrl ?? 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
  const common = new URLSearchParams({ format: 'jsonv2', addressdetails: '1' });
  if (opts.language) common.set('accept-language', opts.language);

  async function getJson<R>(path: string, params: URLSearchParams, signal?: AbortSignal): Promise<R | null> {
    const res = await fetch(`${base}${path}?${params}`, { signal, headers: { Accept: 'application/json' } });
    return res.ok ? ((await res.json()) as R) : null;
  }

  return {
    async search(query, signal) {
      const q = query.trim();
      if (q.length < 3) return [];
      const p = new URLSearchParams(common);
      p.set('q', q);
      p.set('limit', String(opts.limit ?? 6));
      if (opts.countryCodes) p.set('countrycodes', opts.countryCodes);
      const list = await getJson<NominatimItem[]>('/search', p, signal);
      return (list ?? []).map(fromNominatim).filter((r): r is PlaceResult => r !== null);
    },
    async reverse(lat, lng, signal) {
      if (!inRange(lat, lng)) return null;
      const p = new URLSearchParams(common);
      p.set('lat', String(lat));
      p.set('lon', String(lng));
      const item = await getJson<NominatimItem>('/reverse', p, signal);
      return item ? fromNominatim(item) : null;
    },
  };
}
