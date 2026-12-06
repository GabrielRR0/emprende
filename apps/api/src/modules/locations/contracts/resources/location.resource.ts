import type { LocalizedText } from '@app/shared';

export interface LocationResource {
  id: string;
  name: LocalizedText;
  address: string;
  lat: number;
  lng: number;
  hours: LocalizedText | null;
  phone: string | null;
  position: number;
}

export interface LocationListResource {
  items: LocationResource[];
  /** Tope del plan; null = ilimitado. Si hay mas (bajo de plan), el sitio publico muestra solo las primeras. */
  limit: number | null;
}

export interface DeliveryZoneResource {
  id: string;
  name: LocalizedText;
  lat: number;
  lng: number;
  radiusKm: number;
  fee: number;
  eta: LocalizedText | null;
  active: boolean;
}

export interface DeliveryZoneListResource {
  items: DeliveryZoneResource[];
  limit: number | null;
}
