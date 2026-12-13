import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { SiteData } from '@app/shared';
import { SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { ResolveSiteQueryDto } from '@/modules/public/contracts/dto/resolve-site-query.dto';
import { PublicSitesService } from '@/modules/public/services/public-sites.service';
import { CacheSupport } from '@/support/cache';

/** Lo que consume apps/sites para pintar un sitio. Igual para todos: se puede guardar en el CDN. */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller('sites')
export class PublicSitesController {
  constructor(private readonly publicSitesService: PublicSitesService) {}

  @CacheSupport.HttpCache('publicSite')
  @Get('resolve')
  resolve(@Query() query: ResolveSiteQueryDto): Promise<SiteData> {
    return this.publicSitesService.resolve(query.host);
  }

  /** Lista de sitios publicados para el sitemap de la plataforma (slug, direccion y fecha). */
  @CacheSupport.HttpCache('publicSite')
  @Get('sitemap')
  sitemap(): Promise<Array<{ slug: string; origin: string; updatedAt: string }>> {
    return this.publicSitesService.sitemapEntries();
  }
}
