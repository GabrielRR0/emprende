import { IsUUID, Matches } from 'class-validator';

const KEY = /^[a-z][a-z0-9-]{0,39}$/;

/** :siteId de la ruta. */
export class SiteParamsDto {
  @IsUUID()
  siteId: string;
}

/** :siteId y :pageKey. */
export class PageParamsDto extends SiteParamsDto {
  @Matches(KEY)
  pageKey: string;
}

/** :siteId, :pageKey y :sectionKey. */
export class SectionParamsDto extends PageParamsDto {
  @Matches(KEY)
  sectionKey: string;
}
