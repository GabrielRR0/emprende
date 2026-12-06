import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TEMPLATE_CATEGORIES, type TemplateCategory } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { DbSupport } from '@/support/db';
import type { AdminTemplateResource, TemplateDetailResource, TemplateResource } from '../../contracts/resources';
import { toAdminTemplateResource, toTemplateDetailResource, toTemplateResource } from '../../utils/template-mapper';

type Tx = DbSupport.Prisma.TransactionClient;

/** Tope de plantillas por respuesta (el catalogo crece con PRs, pero nunca a miles). */
const MAX_LISTED = 300;

/** Plantillas que se ofrecen: estan en el repositorio y el admin no las apago. */
const OFFERED = { available: true, active: true } satisfies DbSupport.Prisma.TemplateWhereInput;

/** Leer el catalogo, y decidir si un sitio puede usar una plantilla. */
@Injectable()
export class TemplateCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(category?: TemplateCategory): Promise<TemplateResource[]> {
    const rows = await this.prisma.template.findMany({
      where: { ...OFFERED, ...(category ? { category } : { kind: 'site' }) },
      orderBy: [{ featured: 'desc' }, { id: 'asc' }],
      take: MAX_LISTED,
    });
    return rows.map(toTemplateResource);
  }

  async detail(id: string): Promise<TemplateDetailResource> {
    const row = await this.prisma.template.findFirst({ where: { id, ...OFFERED } });
    if (!row) throw new NotFoundException('Plantilla no encontrada');
    return toTemplateDetailResource(row);
  }

  async adminList(): Promise<AdminTemplateResource[]> {
    const rows = await this.prisma.template.findMany({ include: { _count: { select: { sites: true } } }, orderBy: { id: 'asc' }, take: MAX_LISTED });
    return rows.map(toAdminTemplateResource);
  }

  async adminOne(id: string): Promise<AdminTemplateResource> {
    const row = await this.prisma.template.findUnique({ where: { id }, include: { _count: { select: { sites: true } } } });
    if (!row) throw new NotFoundException('Plantilla no encontrada');
    return toAdminTemplateResource(row);
  }

  /**
   * La plantilla, si un sitio de esta categoria y este plan puede elegirla: se ofrece, es de sitio, es de su categoria y
   * su plan minimo no es mayor que el del sitio. Se lee con la transaccion de quien la va a guardar.
   */
  async usable(tx: Tx, templateId: string, category: TemplateCategory, plan: Pick<DbSupport.Plan, 'rank'>): Promise<DbSupport.Template> {
    const template = await tx.template.findFirst({ where: { id: templateId, ...OFFERED } });
    if (!template) throw new BadRequestException('Esa plantilla no existe o ya no se ofrece');
    if (template.kind !== TEMPLATE_CATEGORIES[category].kind || template.category !== category) {
      throw new BadRequestException('La plantilla no es de la categoria del sitio');
    }
    if (template.minPlan) {
      const min = await tx.plan.findUnique({ where: { code: template.minPlan }, select: { rank: true } });
      // Un plan minimo que ya no existe deja la plantilla cerrada (valor seguro), nunca abierta.
      if (!min || plan.rank < min.rank) {
        throw new BadRequestException({ message: 'Esa plantilla es de un plan superior', code: 'TEMPLATE_NEEDS_PLAN', minPlan: template.minPlan });
      }
    }
    return template;
  }
}
