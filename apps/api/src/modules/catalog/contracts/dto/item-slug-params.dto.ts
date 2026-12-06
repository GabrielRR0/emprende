import { IsItemSlugValue } from '../../utils/item-fields';

/** :slug de un producto. */
export class ItemSlugParamsDto {
  @IsItemSlugValue()
  slug: string;
}
