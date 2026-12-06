import { Module } from '@nestjs/common';
import { PlansModule } from '@/modules/plans';
import { SitesModule } from '@/modules/sites';
import { LocationsController } from './controllers/private/merchant/locations.controller';
import { PublicDeliveryController } from './controllers/public/public-delivery.controller';
import { LocationsReadService } from './services/locations-read.service';
import { LocationsWriteService } from './services/locations-write.service';
import { LocationsService } from './services/locations.service';

/** /api/sites/:siteId/locations (dueno) y LocationsService para pedidos y el sitio publico. */
@Module({
  imports: [SitesModule, PlansModule],
  controllers: [LocationsController],
  providers: [LocationsService, LocationsReadService, LocationsWriteService],
  exports: [LocationsService],
})
export class LocationsModule {}

/** /api/public/delivery (apps/sites). */
@Module({
  imports: [LocationsModule],
  controllers: [PublicDeliveryController],
})
export class LocationsPublicModule {}
