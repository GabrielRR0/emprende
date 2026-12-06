import { Injectable } from '@nestjs/common';
import { zoneFor, type GeoPoint, type LocalizedText, type SiteStore, type StoreDeliveryQuote } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import { LiveSiteService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { DeliveryZoneListResource, LocationListResource } from '../contracts/resources';
import { toLocationResource, toStoreLocation, toStoreZone, toZoneResource } from '../utils/location-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

/** Tope duro de lo que se lee de una vez, aunque el plan sea ilimitado. */
const HARD_MAX = 200;
const take = (limit: number | null) => Math.min(limit ?? HARD_MAX, HARD_MAX);

/**
 * Leer sedes y zonas, y decidir el costo de envio. Si el sitio bajo de plan y tiene mas de las que permite, el publico
 * (y el checkout) usan solo las primeras por fecha de creacion: no se borra nada.
 */
@Injectable()
export class LocationsReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
    private readonly live: LiveSiteService,
  ) {}

  async listLocations(siteId: string): Promise<LocationListResource> {
    const [rows, limits] = await Promise.all([
      this.prisma.siteLocation.findMany({ where: { siteId }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: HARD_MAX }),
      this.limits.limitsOfSite(this.prisma, siteId),
    ]);
    return { items: rows.map(toLocationResource), limit: limits.locations };
  }

  async listZones(siteId: string): Promise<DeliveryZoneListResource> {
    const [rows, limits] = await Promise.all([
      this.prisma.deliveryZone.findMany({ where: { siteId }, orderBy: { createdAt: 'asc' }, take: HARD_MAX }),
      this.limits.limitsOfSite(this.prisma, siteId),
    ]);
    return { items: rows.map(toZoneResource), limit: limits.deliveryZones };
  }

  /** Sedes que valen para el publico y para "retiro en sede". */
  async usableLocations(tx: Tx, siteId: string) {
    const limits = await this.limits.limitsOfSite(tx, siteId);
    const rows = await tx.siteLocation.findMany({ where: { siteId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: take(limits.locations) });
    return rows.sort((a, b) => a.position - b.position);
  }

  /** Zonas activas que valen para el publico y para cotizar. */
  async usableZones(tx: Tx, siteId: string) {
    const limits = await this.limits.limitsOfSite(tx, siteId);
    return tx.deliveryZone.findMany({ where: { siteId, active: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: take(limits.deliveryZones) });
  }

  async storeParts(siteId: string): Promise<Pick<SiteStore, 'locations' | 'deliveryZones'>> {
    const [locations, zones] = await Promise.all([this.usableLocations(this.prisma, siteId), this.usableZones(this.prisma, siteId)]);
    return { locations: locations.map(toStoreLocation), deliveryZones: zones.map(toStoreZone) };
  }

  /**
   * La zona que cubre el punto y su costo, calculados AQUI (distancia haversine de @app/shared). Lo que diga el
   * navegador sobre la zona o el costo no se usa nunca. Si varias cubren el punto, gana la mas barata.
   */
  async quote(tx: Tx, siteId: string, point: GeoPoint): Promise<{ zone: DbSupport.DeliveryZone; fee: number } | null> {
    const zones = await this.usableZones(tx, siteId);
    const zone = zoneFor(point, zones);
    return zone ? { zone, fee: zone.fee } : null;
  }

  async publicQuote(host: string, point: GeoPoint): Promise<StoreDeliveryQuote> {
    const site = await this.live.storeByHost(host);
    const result = await this.quote(this.prisma, site.id, point);
    if (!result) return { covered: false, zone: null, fee: null };
    const { zone, fee } = result;
    return { covered: true, zone: { id: zone.id, name: zone.name as unknown as LocalizedText, eta: (zone.eta as unknown as LocalizedText | null) ?? null }, fee };
  }
}
