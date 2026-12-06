import { IsUUID } from 'class-validator';

/** :siteId de la ruta. */
export class CatalogSiteParamsDto {
  @IsUUID()
  siteId: string;
}

/** :siteId y :itemId. */
export class ItemParamsDto extends CatalogSiteParamsDto {
  @IsUUID()
  itemId: string;
}

/** :siteId y :categoryId. */
export class CategoryParamsDto extends CatalogSiteParamsDto {
  @IsUUID()
  categoryId: string;
}
