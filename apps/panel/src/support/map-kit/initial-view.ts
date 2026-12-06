import type { MapView } from '@app/map-kit';

/** "lat,lng,zoom" -> vista inicial; si el texto no sirve se usa Santiago (nunca un mapa en blanco por una variable mal escrita). */
export function parseCenter(text: string): MapView {
  const [lat, lng, zoom] = text.split(',').map((part) => Number(part.trim()));
  const ok = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat!) <= 90 && Math.abs(lng!) <= 180;
  return ok ? { lat: lat!, lng: lng!, zoom: Number.isFinite(zoom) && zoom! >= 1 && zoom! <= 18 ? zoom! : 10 } : { lat: -33.45, lng: -70.66, zoom: 10 };
}
