import { Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { OwnershipService } from '@/modules/security';
import type { CreateSiteDto } from '../contracts/dto/create-site.dto';
import type { ListSitesQueryDto } from '../contracts/dto/list-sites-query.dto';
import type { SetSiteSuspensionDto } from '../contracts/dto/set-site-suspension.dto';
import type { UpdateSiteDto } from '../contracts/dto/update-site.dto';
import { SitePolicy } from './access/site.policy';
import { SiteAdminService } from './admin/site-admin.service';
import { SiteCatalogService } from './catalog/site-catalog.service';
import { SiteWriteService } from './management/site-write.service';

/** Fachada del modulo: controllers y otros modulos (site-content) solo hablan con este service. */
@Injectable()
export class SitesService {
  constructor(
    private readonly catalog: SiteCatalogService,
    private readonly writer: SiteWriteService,
    private readonly admin: SiteAdminService,
    private readonly policy: SitePolicy,
    private readonly ownership: OwnershipService,
  ) {}

  mine(user: AuthUserContext) {
    return this.catalog.mine(user);
  }
  one(user: AuthUserContext, id: string, ctx: RequestContext) {
    return this.catalog.one(user, id, ctx);
  }
  checkSlug(slug: string) {
    return this.catalog.checkSlug(slug);
  }
  create(user: AuthUserContext, dto: CreateSiteDto, ctx: RequestContext) {
    return this.writer.create(user, dto, ctx);
  }
  update(user: AuthUserContext, id: string, dto: UpdateSiteDto, ctx: RequestContext) {
    return this.writer.update(user, id, dto, ctx);
  }
  setPublished(user: AuthUserContext, id: string, published: boolean, ctx: RequestContext) {
    return this.writer.setPublished(user, id, published, ctx);
  }
  adminList(query: ListSitesQueryDto) {
    return this.admin.list(query);
  }
  setSuspension(id: string, dto: SetSiteSuspensionDto) {
    return this.admin.setSuspension(id, dto);
  }
  /** Al cambiar el estado de una cuenta: sus sitios publicos se ocultan o vuelven al instante. */
  forgetOwnerSites(ownerId: string) {
    return this.admin.forgetOwnerSites(ownerId);
  }
  /** El sitio si es de este usuario (404 y auditado si no). Lo usan los modulos que cuelgan de un sitio. */
  requireOwned(user: AuthUserContext, id: string, action: 'view' | 'edit', ctx: RequestContext) {
    return this.ownership.require(this.policy, user, id, action, ctx);
  }
}
