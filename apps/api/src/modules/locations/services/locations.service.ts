import { Injectable } from '@nestjs/common';
import type { GeoPoint } from '@app/shared';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CreateLocationDto, CreateZoneDto, UpdateLocationDto, UpdateZoneDto } from '../contracts/dto/location.dto';
import { LocationsReadService } from './locations-read.service';
import { LocationsWriteService } from './locations-write.service';

type Tx = DbSupport.Prisma.TransactionClient;

/** Fachada del modulo: controllers y otros modulos (pedidos, public) solo hablan con este service. */
@Injectable()
export class LocationsService {
  constructor(
    private readonly reader: LocationsReadService,
    private readonly writer: LocationsWriteService,
    private readonly sites: SitesService,
    private readonly audit: AuditService,
  ) {}

  async listLocations(user: AuthUserContext, siteId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.listLocations(siteId);
  }
  async createLocation(user: AuthUserContext, siteId: string, dto: CreateLocationDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const row = await this.writer.createLocation(siteId, dto);
    await this.log('locations.created', user, siteId, row.id, ctx);
    return row;
  }
  async updateLocation(user: AuthUserContext, siteId: string, id: string, dto: UpdateLocationDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const row = await this.writer.updateLocation(siteId, id, dto);
    await this.log('locations.updated', user, siteId, id, ctx);
    return row;
  }
  async removeLocation(user: AuthUserContext, siteId: string, id: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    await this.writer.removeLocation(siteId, id);
    await this.log('locations.deleted', user, siteId, id, ctx);
  }

  async listZones(user: AuthUserContext, siteId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.listZones(siteId);
  }
  async createZone(user: AuthUserContext, siteId: string, dto: CreateZoneDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const row = await this.writer.createZone(siteId, dto);
    await this.log('delivery_zones.created', user, siteId, row.id, ctx);
    return row;
  }
  async updateZone(user: AuthUserContext, siteId: string, id: string, dto: UpdateZoneDto, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const row = await this.writer.updateZone(siteId, id, dto);
    await this.log('delivery_zones.updated', user, siteId, id, ctx);
    return row;
  }
  async removeZone(user: AuthUserContext, siteId: string, id: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    await this.writer.removeZone(siteId, id);
    await this.log('delivery_zones.deleted', user, siteId, id, ctx);
  }

  publicQuote(host: string, point: GeoPoint) {
    return this.reader.publicQuote(host, point);
  }
  storeParts(siteId: string) {
    return this.reader.storeParts(siteId);
  }
  quote(tx: Tx, siteId: string, point: GeoPoint) {
    return this.reader.quote(tx, siteId, point);
  }
  usableLocations(tx: Tx, siteId: string) {
    return this.reader.usableLocations(tx, siteId);
  }

  private log(action: string, user: AuthUserContext, siteId: string, id: string, ctx: RequestContext) {
    return this.audit.log({ action, userId: user.id, resource: 'Site', resourceId: siteId, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { id } });
  }
}
