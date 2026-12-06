import { Module } from '@nestjs/common';
import { MediaModule } from '@/modules/media';
import { PlansModule } from '@/modules/plans';
import { SitesModule } from '@/modules/sites';
import { SiteContentController } from './controllers/private/merchant/site-content.controller';
import { SiteContentReadService } from './services/site-content-read.service';
import { SiteContentWriteService } from './services/site-content-write.service';
import { SiteContentService } from './services/site-content.service';

/** /api/sites/:siteId/content */
@Module({
  imports: [SitesModule, PlansModule, MediaModule],
  controllers: [SiteContentController],
  providers: [SiteContentService, SiteContentReadService, SiteContentWriteService],
})
export class SiteContentModule {}
