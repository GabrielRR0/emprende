import type { LocalizedText, StoreDeliveryZone, StoreLocation } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { DeliveryZoneResource, LocationResource } from '../contracts/resources';

const text = (value: DbSupport.Prisma.JsonValue | null) => (value as unknown as LocalizedText | null) ?? null;

export const toLocationResource = (l: DbSupport.SiteLocation): LocationResource => ({
  id: l.id,
  name: text(l.name) as LocalizedText,
  address: l.address,
  lat: l.lat,
  lng: l.lng,
  hours: text(l.hours),
  phone: l.phone,
  position: l.position,
});

export const toZoneResource = (z: DbSupport.DeliveryZone): DeliveryZoneResource => ({
  id: z.id,
  name: text(z.name) as LocalizedText,
  lat: z.lat,
  lng: z.lng,
  radiusKm: z.radiusKm,
  fee: z.fee,
  eta: text(z.eta),
  active: z.active,
});

/** Lo que ve el comprador: sin orden interno. */
export const toStoreLocation = (l: DbSupport.SiteLocation): StoreLocation => ({
  id: l.id,
  name: text(l.name) as LocalizedText,
  address: l.address,
  lat: l.lat,
  lng: l.lng,
  hours: text(l.hours),
  phone: l.phone,
});

/** Lo que ve el comprador: solo zonas activas, sin el indicador. */
export const toStoreZone = (z: DbSupport.DeliveryZone): StoreDeliveryZone => ({
  id: z.id,
  name: text(z.name) as LocalizedText,
  lat: z.lat,
  lng: z.lng,
  radiusKm: z.radiusKm,
  fee: z.fee,
  eta: text(z.eta),
});
