import { Module } from '@nestjs/common';
import { AdminTemplatesController } from './controllers/private/admin/admin-templates.controller';
import { TemplatesController } from './controllers/public/templates.controller';
import { TemplateCatalogService } from './services/catalog/template-catalog.service';
import { TemplateFlagsService } from './services/management/template-flags.service';
import { TemplateSyncService } from './services/sync/template-sync.service';
import { TemplatesService } from './services/templates.service';

/** Galeria publica (/api/templates) y TemplatesService para sites y el comando de sync. */
@Module({
  controllers: [TemplatesController],
  providers: [TemplatesService, TemplateCatalogService, TemplateFlagsService, TemplateSyncService],
  exports: [TemplatesService],
})
export class TemplatesModule {}

/** Panel admin (/api/<admin>/templates). Aparte porque cada modulo se monta en una sola ruta. */
@Module({
  imports: [TemplatesModule],
  controllers: [AdminTemplatesController],
})
export class TemplatesAdminModule {}
