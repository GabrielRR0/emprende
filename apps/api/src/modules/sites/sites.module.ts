import { Module } from '@nestjs/common';
import { PlansModule } from '@/modules/plans';
import { SecurityModule } from '@/modules/security';
import { TemplatesModule } from '@/modules/templates';
import { AdminSitesController } from './controllers/private/admin/admin-sites.controller';
import { SitesController } from './controllers/private/merchant/sites.controller';
import { SitePolicy } from './services/access/site.policy';
import { SiteAdminService } from './services/admin/site-admin.service';
import { SiteCatalogService } from './services/catalog/site-catalog.service';
import { SiteAddressService } from './services/public/site-address.service';
import { LiveSiteService } from './services/public/live-site.service';
import { SiteWriteService } from './services/management/site-write.service';
import { SitesService } from './services/sites.service';

/** Rutas del emprendedor (/api/sites) y SitesService para los modulos que cuelgan de un sitio. */
@Module({
  imports: [SecurityModule, PlansModule, TemplatesModule],
  controllers: [SitesController],
  providers: [SitesService, SiteCatalogService, SiteWriteService, SiteAdminService, SitePolicy, LiveSiteService, SiteAddressService],
  exports: [SitesService, LiveSiteService, SiteAddressService],
})
export class SitesModule {}

/** Panel admin (/api/<admin>/sites). Aparte porque cada modulo se monta en una sola ruta. */
@Module({
  imports: [SitesModule],
  controllers: [AdminSitesController],
})
export class SitesAdminModule {}
