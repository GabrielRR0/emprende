import { Module } from '@nestjs/common';
import { MediaModule } from '@/modules/media';
import { PlansModule } from '@/modules/plans';
import { SitesModule } from '@/modules/sites';
import { CatalogCategoriesController } from './controllers/private/merchant/catalog-categories.controller';
import { CatalogItemsController } from './controllers/private/merchant/catalog-items.controller';
import { PublicCatalogController } from './controllers/public/public-catalog.controller';
import { CatalogService } from './services/catalog.service';
import { CategoryService } from './services/categories/category.service';
import { ItemReadService } from './services/items/item-read.service';
import { ItemWriteService } from './services/items/item-write.service';
import { PublicCatalogService } from './services/public/public-catalog.service';

const providers = [CatalogService, ItemReadService, ItemWriteService, CategoryService, PublicCatalogService];

/** /api/sites/:siteId/catalog (dueno) y CatalogService para pedidos y el sitio publico. */
@Module({
  imports: [SitesModule, PlansModule, MediaModule],
  controllers: [CatalogItemsController, CatalogCategoriesController],
  providers,
  exports: [CatalogService],
})
export class CatalogModule {}

/** /api/public/catalog (apps/sites). Aparte porque cada modulo se monta en una sola ruta. */
@Module({
  imports: [CatalogModule],
  controllers: [PublicCatalogController],
})
export class CatalogPublicModule {}
