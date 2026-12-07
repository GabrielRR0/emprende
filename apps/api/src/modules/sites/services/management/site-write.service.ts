import { ConflictException, Injectable } from '@nestjs/common';
import { DEFAULT_LOCALE, DEFAULT_THEME, type TemplateCategory } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { PlanLimitsService } from '@/modules/plans';
import { OwnershipService } from '@/modules/security';
import { TemplatesService } from '@/modules/templates';
import { CacheSupport } from '@/support/cache';
import { DbSupport } from '@/support/db';
import type { CreateSiteDto } from '../../contracts/dto/create-site.dto';
import type { UpdateSiteDto } from '../../contracts/dto/update-site.dto';
import type { SiteResource } from '../../contracts/resources';
import { publicSiteCacheKey } from '../../utils/site-address';
import { mergeTheme } from '../../utils/site-mapper';
import { SitePolicy } from '../access/site.policy';
import { SiteCatalogService } from '../catalog/site-catalog.service';

const isUniqueViolation = (error: unknown) => error instanceof DbSupport.Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Crear, editar, publicar y despublicar sitios. Todo cambio visible sube `version` y borra la cache del sitio publico.
 * El tope de sitios por cuenta lo decide PlanLimitsService dentro de la misma transaccion que crea.
 */
@Injectable()
export class SiteWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: SitePolicy,
    private readonly ownership: OwnershipService,
    private readonly limits: PlanLimitsService,
    private readonly templates: TemplatesService,
    private readonly catalog: SiteCatalogService,
    private readonly cache: CacheSupport.Service,
    private readonly audit: AuditService,
  ) {}

  async create(user: AuthUserContext, dto: CreateSiteDto, context: RequestContext): Promise<SiteResource> {
    let created: DbSupport.Site;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const plan = await this.limits.assertCanCreateSite(tx, user.id);
        await this.templates.usable(tx, dto.templateId, dto.category, plan);
        return tx.site.create({
          data: {
            ownerId: user.id,
            slug: dto.slug,
            name: dto.name,
            category: dto.category,
            templateId: dto.templateId,
            planId: plan.id,
            theme: { ...DEFAULT_THEME },
            locales: dto.locales ?? [DEFAULT_LOCALE],
          },
        });
      });
    } catch (error) {
      // El slug es unico en la base: si dos lo piden a la vez, el segundo recibe 409 (nada queda a medias).
      if (isUniqueViolation(error)) throw new ConflictException({ message: 'Ese nombre ya esta en uso', code: 'SLUG_TAKEN' });
      throw error;
    }
    await this.log('sites.created', user, created.id, context, { slug: created.slug, templateId: created.templateId });
    return this.catalog.byId(created.id);
  }

  async update(user: AuthUserContext, id: string, dto: UpdateSiteDto, context: RequestContext): Promise<SiteResource> {
    await this.ownership.require(this.policy, user, id, 'edit', context);
    const site = await this.prisma.$transaction(async (tx) => {
      const current = await this.locked(tx, id);
      if (dto.templateId && dto.templateId !== current.templateId) {
        await this.templates.usable(tx, dto.templateId, current.category as TemplateCategory, current.plan);
      }
      if (dto.storeTemplateId && dto.storeTemplateId !== current.storeTemplateId) {
        await this.templates.usable(tx, dto.storeTemplateId, 'tienda', current.plan);
      }
      // Los pedidos guardan su moneda, pero uno abierto se cobraria en otra: se cierran (o rechazan) antes de cambiarla.
      if (dto.currency && dto.currency !== current.currency) {
        const open = await tx.order.count({ where: { siteId: id, status: { in: [DbSupport.OrderStatus.PENDING, DbSupport.OrderStatus.ACCEPTED] } } });
        if (open > 0) throw new ConflictException({ message: 'Hay pedidos abiertos: ciérralos antes de cambiar la moneda', code: 'OPEN_ORDERS' });
      }
      return tx.site.update({
        where: { id },
        data: {
          name: dto.name,
          templateId: dto.templateId,
          // Se mezcla con el tema guardado: quien cambia solo el color no pisa la animacion (ni al reves) con una copia vieja.
          theme: dto.theme ? { ...mergeTheme(current.theme, dto.theme) } : undefined,
          locales: dto.locales,
          currency: dto.currency,
          storeTemplateId: dto.storeTemplateId,
          version: { increment: 1 },
        },
      });
    });
    await this.cache.forgetKey(publicSiteCacheKey(site.slug));
    await this.log('sites.updated', user, id, context, { fields: Object.keys(dto) });
    return this.catalog.byId(id);
  }

  /** Publicar o volver a borrador: decision del emprendedor (la suspension del admin va aparte y no la cambia). */
  async setPublished(user: AuthUserContext, id: string, published: boolean, context: RequestContext): Promise<SiteResource> {
    await this.ownership.require(this.policy, user, id, 'edit', context);
    const site = await this.prisma.site.update({
      where: { id },
      data: published
        ? { status: DbSupport.SiteStatus.PUBLISHED, publishedAt: new Date(), version: { increment: 1 } }
        : { status: DbSupport.SiteStatus.DRAFT, version: { increment: 1 } },
    });
    await this.cache.forgetKey(publicSiteCacheKey(site.slug));
    await this.log(published ? 'sites.published' : 'sites.unpublished', user, id, context);
    return this.catalog.byId(id);
  }

  /** El sitio con su plan, con la fila bloqueada hasta el final de la transaccion. */
  private async locked(tx: DbSupport.Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "Site" WHERE "id" = ${id} FOR UPDATE`;
    return tx.site.findUniqueOrThrow({ where: { id }, include: { plan: true } });
  }

  private log(action: string, user: AuthUserContext, id: string, context: RequestContext, metadata?: unknown) {
    return this.audit.log({ action, userId: user.id, resource: 'Site', resourceId: id, ip: context.ip, userAgent: context.userAgent, metadata });
  }
}
