import { Body, Controller, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StoreDeliveryQuote } from '@app/shared';
import { SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { DeliveryQuoteDto, DeliveryQuoteQueryDto } from '@/modules/locations/contracts/dto/location.dto';
import { LocationsService } from '@/modules/locations/services/locations.service';

/**
 * Cotizar el envio (/api/public/delivery/quote). Es POST para que el punto del comprador no quede en logs ni caches
 * de URL; se limita por la IP del visitante como toda escritura del cliente `sites`.
 */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller()
export class PublicDeliveryController {
  constructor(private readonly locationsService: LocationsService) {}

  @HttpCode(200)
  @Post('quote')
  quote(@Query() query: DeliveryQuoteQueryDto, @Body() dto: DeliveryQuoteDto): Promise<StoreDeliveryQuote> {
    return this.locationsService.publicQuote(query.host, { lat: dto.lat, lng: dto.lng });
  }
}
