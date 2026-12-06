import { Module } from '@nestjs/common';
import { PlansModule } from '@/modules/plans';
import { SecurityModule } from '@/modules/security';
import { SitesModule } from '@/modules/sites';
import { MediaController } from './controllers/private/merchant/media.controller';
import { MediaLibraryService } from './services/media-library.service';
import { MediaStoreService } from './services/media-store.service';
import { MediaService } from './services/media.service';

/** /api/sites/:siteId/media y MediaService para catalogo, contenido y pagos. */
@Module({
  imports: [SitesModule, PlansModule, SecurityModule],
  controllers: [MediaController],
  providers: [MediaService, MediaStoreService, MediaLibraryService],
  exports: [MediaService],
})
export class MediaModule {}
