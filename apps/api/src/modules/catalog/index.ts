// Archivo padre del modulo: lo unico que otros modulos pueden importar.
export { CatalogModule, CatalogPublicModule } from './catalog.module';
export { CatalogService } from './services/catalog.service';
export { isAvailable, type ItemWithParts } from './utils/item-mapper';
