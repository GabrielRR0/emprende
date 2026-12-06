import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import {
  CreateLocationDto,
  CreateZoneDto,
  LocationParamsDto,
  LocationSiteParamsDto,
  UpdateLocationDto,
  UpdateZoneDto,
  ZoneParamsDto,
} from '@/modules/locations/contracts/dto/location.dto';
import type { DeliveryZoneListResource, DeliveryZoneResource, LocationListResource, LocationResource } from '@/modules/locations/contracts/resources';
import { LocationsService } from '@/modules/locations/services/locations.service';

/** Sedes (/api/sites/:siteId/locations/places) y zonas de entrega (/zones). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / sedes y zonas')
@Controller()
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get('places')
  listLocations(@Param() params: LocationSiteParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<LocationListResource> {
    return this.locationsService.listLocations(user, params.siteId, ctx);
  }

  @Post('places')
  createLocation(
    @Param() params: LocationSiteParamsDto,
    @Body() dto: CreateLocationDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<LocationResource> {
    return this.locationsService.createLocation(user, params.siteId, dto, ctx);
  }

  @Patch('places/:locationId')
  updateLocation(
    @Param() params: LocationParamsDto,
    @Body() dto: UpdateLocationDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<LocationResource> {
    return this.locationsService.updateLocation(user, params.siteId, params.locationId, dto, ctx);
  }

  @HttpCode(204)
  @Delete('places/:locationId')
  removeLocation(@Param() params: LocationParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.locationsService.removeLocation(user, params.siteId, params.locationId, ctx);
  }

  @Get('zones')
  listZones(@Param() params: LocationSiteParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<DeliveryZoneListResource> {
    return this.locationsService.listZones(user, params.siteId, ctx);
  }

  @Post('zones')
  createZone(
    @Param() params: LocationSiteParamsDto,
    @Body() dto: CreateZoneDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<DeliveryZoneResource> {
    return this.locationsService.createZone(user, params.siteId, dto, ctx);
  }

  @Patch('zones/:zoneId')
  updateZone(
    @Param() params: ZoneParamsDto,
    @Body() dto: UpdateZoneDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<DeliveryZoneResource> {
    return this.locationsService.updateZone(user, params.siteId, params.zoneId, dto, ctx);
  }

  @HttpCode(204)
  @Delete('zones/:zoneId')
  removeZone(@Param() params: ZoneParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.locationsService.removeZone(user, params.siteId, params.zoneId, ctx);
  }
}
