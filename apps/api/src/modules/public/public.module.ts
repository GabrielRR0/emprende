import { Module } from '@nestjs/common';
import { CatalogModule } from '@/modules/catalog';
import { LocationsModule } from '@/modules/locations';
import { SitesModule } from '@/modules/sites';
import { PublicSitesController } from './controllers/public/public-sites.controller';
import { PublicSitesService } from './services/public-sites.service';

/** /api/public: lo que leen los sitios de los clientes (apps/sites). Sin sesion, sin datos personales. */
@Module({
  imports: [CatalogModule, LocationsModule, SitesModule],
  controllers: [PublicSitesController],
  providers: [PublicSitesService],
})
export class PublicModule {}
