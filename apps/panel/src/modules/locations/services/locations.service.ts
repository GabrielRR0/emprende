import type { LocalizedText } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de LocationResource / DeliveryZoneResource del API (modules/locations/contracts/resources). */
export interface Place {
  id: string;
  name: LocalizedText;
  address: string;
  lat: number;
  lng: number;
  hours: LocalizedText | null;
  phone: string | null;
  position: number;
}
export interface Zone {
  id: string;
  name: LocalizedText;
  lat: number;
  lng: number;
  radiusKm: number;
  fee: number;
  eta: LocalizedText | null;
  active: boolean;
}
export interface PlaceInput {
  name: LocalizedText;
  address: string;
  lat: number;
  lng: number;
  hours: LocalizedText | null;
  phone: string | null;
}
export interface ZoneInput {
  name: LocalizedText;
  lat: number;
  lng: number;
  radiusKm: number;
  fee: number;
  eta: LocalizedText | null;
  active: boolean;
}
export interface Listed<T> {
  items: T[];
  /** Tope del plan; null = ilimitado. */
  limit: number | null;
}

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}/locations`;

export const locationsService = {
  places: (siteId: string) => api<Listed<Place>>(`${base(siteId)}/places`),
  createPlace: (siteId: string, input: PlaceInput) => api<Place>(`${base(siteId)}/places`, { method: 'POST', json: input }),
  updatePlace: (siteId: string, id: string, input: PlaceInput) => api<Place>(`${base(siteId)}/places/${encodeURIComponent(id)}`, { method: 'PATCH', json: input }),
  removePlace: (siteId: string, id: string) => api<void>(`${base(siteId)}/places/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  zones: (siteId: string) => api<Listed<Zone>>(`${base(siteId)}/zones`),
  createZone: (siteId: string, input: ZoneInput) => api<Zone>(`${base(siteId)}/zones`, { method: 'POST', json: input }),
  updateZone: (siteId: string, id: string, input: ZoneInput) => api<Zone>(`${base(siteId)}/zones/${encodeURIComponent(id)}`, { method: 'PATCH', json: input }),
  removeZone: (siteId: string, id: string) => api<void>(`${base(siteId)}/zones/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
