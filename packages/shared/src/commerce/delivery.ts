/** Un punto en el mapa (grados). */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Zona de entrega circular: centro, radio y costo (unidad menor). Los poligonos llegan despues. */
export interface DeliveryZoneShape extends GeoPoint {
  id: string;
  radiusKm: number;
  fee: number;
}

export const isGeoPoint = (value: unknown): value is GeoPoint => {
  if (typeof value !== 'object' || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
};

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distancia en km entre dos puntos (haversine). */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Topes de sedes y zonas (ademas de los limites del plan). */
export const LOCATION_LIMITS = { nameMax: 80, addressMax: 200, hoursMax: 200, etaMax: 60, radiusMinKm: 0.1, radiusMaxKm: 100 } as const;

/**
 * La zona que cubre un punto, o null si ninguna. Si varias lo cubren gana la de menor costo (y a igual costo, la de
 * menor radio y luego el id): el resultado no depende del orden en que llegan las zonas. El borde cuenta como dentro.
 * El API lo calcula siempre: nunca se confia en la zona o el costo que manda el navegador.
 */
export function zoneFor<T extends DeliveryZoneShape>(point: GeoPoint, zones: readonly T[]): T | null {
  const covering = zones.filter((zone) => distanceKm(point, zone) <= zone.radiusKm + 1e-9);
  covering.sort((a, b) => a.fee - b.fee || a.radiusKm - b.radiusKm || a.id.localeCompare(b.id));
  return covering[0] ?? null;
}
