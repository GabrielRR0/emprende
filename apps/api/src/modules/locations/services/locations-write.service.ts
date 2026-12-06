import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { localizedProblems, type Locale } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import { publicSiteCacheKey } from '@/modules/sites';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import { LOCATION_LIMITS, type CreateLocationDto, type CreateZoneDto, type UpdateLocationDto, type UpdateZoneDto } from '../contracts/dto/location.dto';
import type { DeliveryZoneResource, LocationResource } from '../contracts/resources';
import { toLocationResource, toZoneResource } from '../utils/location-mapper';

type Tx = DbSupport.Prisma.TransactionClient;
const json = (value: unknown) => value as DbSupport.Prisma.InputJsonValue;
const optionalJson = (value: unknown) => (value === undefined ? undefined : value === null ? DbSupport.Prisma.DbNull : json(value));

/**
 * Crear, editar y borrar sedes y zonas de entrega. Crear cuenta para el plan (limits.locations / limits.deliveryZones)
 * con el sitio bloqueado. Cada cambio sube la version del sitio y borra su cache publica (viajan en SiteData).
 */
@Injectable()
export class LocationsWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
    private readonly cache: CacheSupport.Service,
  ) {}

  createLocation(siteId: string, dto: CreateLocationDto): Promise<LocationResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertTexts(locales, { name: dto.name, hours: dto.hours }, false);
      await this.limits.assertCanAdd(tx, siteId, 'locations', (t) => t.siteLocation.count({ where: { siteId } }));
      const row = await tx.siteLocation.create({
        data: { siteId, name: json(dto.name), address: dto.address.trim(), lat: dto.lat, lng: dto.lng, hours: optionalJson(dto.hours), phone: dto.phone ?? null, position: dto.position ?? 0 },
      });
      return toLocationResource(row);
    });
  }

  updateLocation(siteId: string, locationId: string, dto: UpdateLocationDto): Promise<LocationResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertTexts(locales, { name: dto.name, hours: dto.hours }, true);
      await this.findLocation(tx, siteId, locationId);
      const row = await tx.siteLocation.update({
        where: { id: locationId },
        data: { name: dto.name ? json(dto.name) : undefined, address: dto.address?.trim(), lat: dto.lat, lng: dto.lng, hours: optionalJson(dto.hours), phone: dto.phone, position: dto.position },
      });
      return toLocationResource(row);
    });
  }

  /** Los pedidos con retiro en esa sede la conservan copiada en su detalle; su enlace queda vacio. */
  removeLocation(siteId: string, locationId: string): Promise<void> {
    return this.changed(siteId, async (tx) => {
      await this.findLocation(tx, siteId, locationId);
      await tx.siteLocation.delete({ where: { id: locationId } });
    });
  }

  createZone(siteId: string, dto: CreateZoneDto): Promise<DeliveryZoneResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertTexts(locales, { name: dto.name, eta: dto.eta }, false);
      await this.limits.assertCanAdd(tx, siteId, 'deliveryZones', (t) => t.deliveryZone.count({ where: { siteId } }));
      const row = await tx.deliveryZone.create({
        data: { siteId, name: json(dto.name), lat: dto.lat, lng: dto.lng, radiusKm: dto.radiusKm, fee: dto.fee, eta: optionalJson(dto.eta), active: dto.active ?? true },
      });
      return toZoneResource(row);
    });
  }

  updateZone(siteId: string, zoneId: string, dto: UpdateZoneDto): Promise<DeliveryZoneResource> {
    return this.changed(siteId, async (tx, locales) => {
      this.assertTexts(locales, { name: dto.name, eta: dto.eta }, true);
      await this.findZone(tx, siteId, zoneId);
      const row = await tx.deliveryZone.update({
        where: { id: zoneId },
        data: { name: dto.name ? json(dto.name) : undefined, lat: dto.lat, lng: dto.lng, radiusKm: dto.radiusKm, fee: dto.fee, eta: optionalJson(dto.eta), active: dto.active },
      });
      return toZoneResource(row);
    });
  }

  /** Un pedido ya hecho conserva su costo de envio; solo pierde el enlace a la zona. */
  removeZone(siteId: string, zoneId: string): Promise<void> {
    return this.changed(siteId, async (tx) => {
      await this.findZone(tx, siteId, zoneId);
      await tx.deliveryZone.delete({ where: { id: zoneId } });
    });
  }

  private assertTexts(locales: Locale[], texts: { name?: unknown; hours?: unknown; eta?: unknown }, partial: boolean) {
    const problems = [
      ...(partial && texts.name === undefined ? [] : localizedProblems('name', texts.name, LOCATION_LIMITS.nameMax, true, locales)),
      ...(texts.hours ? localizedProblems('hours', texts.hours, LOCATION_LIMITS.hoursMax, false, locales) : []),
      ...(texts.eta ? localizedProblems('eta', texts.eta, LOCATION_LIMITS.etaMax, false, locales) : []),
    ];
    if (problems.length > 0) throw new BadRequestException({ message: 'Revisa los datos', problems });
  }

  private async findLocation(tx: Tx, siteId: string, id: string) {
    const row = await tx.siteLocation.findFirst({ where: { id, siteId } });
    if (!row) throw new NotFoundException('Sede no encontrada');
    return row;
  }

  private async findZone(tx: Tx, siteId: string, id: string) {
    const row = await tx.deliveryZone.findFirst({ where: { id, siteId } });
    if (!row) throw new NotFoundException('Zona no encontrada');
    return row;
  }

  private async changed<T>(siteId: string, fn: (tx: Tx, locales: Locale[]) => Promise<T>): Promise<T> {
    const { result, slug } = await this.prisma.$transaction(async (tx) => {
      await this.limits.lockSite(tx, siteId);
      const site = await tx.site.findUniqueOrThrow({ where: { id: siteId }, select: { locales: true, slug: true } });
      const value = await fn(tx, site.locales as Locale[]);
      await tx.site.update({ where: { id: siteId }, data: { version: { increment: 1 } } });
      return { result: value, slug: site.slug };
    });
    await this.cache.forgetKey(publicSiteCacheKey(slug));
    return result;
  }
}
