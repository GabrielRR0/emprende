import { BadRequestException, Injectable } from '@nestjs/common';
import { manifestProblems, type TemplateManifest } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { AuditService } from '@/modules/audit';
import type { TemplateSyncResultResource } from '../../contracts/resources';
import { manifestColumns, manifestHash } from '../../utils/template-mapper';

/**
 * Carga el catalogo de plantillas desde los manifiestos del repositorio (`pnpm templates:sync`, en cada despliegue).
 *   - Todo o nada: si un manifiesto no es valido (o pide un plan que no existe) no se escribe ninguno.
 *   - Solo escribe lo que viene del manifiesto. `active` y `featured` son decisiones del admin: el sync nunca las toca.
 *   - Una plantilla que ya no esta en el repositorio NO se borra (hay sitios que la usan): queda `available = false`.
 *   - La auditoria va dentro de la transaccion: sin registro, no hay cambio.
 */
@Injectable()
export class TemplateSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async sync(input: unknown[]): Promise<TemplateSyncResultResource> {
    // Una lista vacia retiraria todo el catalogo: casi siempre es un error de ruta al buscar los manifiestos.
    if (input.length === 0) throw new BadRequestException('No se encontro ningun manifiesto: no se sincroniza nada');
    const manifests = await this.validated(input);

    return this.prisma.$transaction(async (tx) => {
      const result: TemplateSyncResultResource = { created: [], updated: [], unchanged: [], retired: [] };
      const now = new Date();
      for (const manifest of manifests) {
        const current = await tx.template.findUnique({ where: { id: manifest.id }, select: { manifestHash: true, available: true } });
        if (!current) {
          await tx.template.create({ data: { id: manifest.id, ...manifestColumns(manifest), syncedAt: now } });
          result.created.push(manifest.id);
        } else if (current.manifestHash !== manifestHash(manifest) || !current.available) {
          await tx.template.update({ where: { id: manifest.id }, data: { ...manifestColumns(manifest), available: true, syncedAt: now } });
          result.updated.push(manifest.id);
        } else {
          result.unchanged.push(manifest.id);
        }
      }

      const ids = manifests.map((m) => m.id);
      const gone = await tx.template.findMany({ where: { available: true, id: { notIn: ids } }, select: { id: true } });
      if (gone.length > 0) {
        await tx.template.updateMany({ where: { id: { in: gone.map((t) => t.id) } }, data: { available: false, syncedAt: now } });
        result.retired.push(...gone.map((t) => t.id));
      }

      await this.audit.logStrict({ action: 'templates.sync', resource: 'Template', metadata: result }, tx);
      return result;
    });
  }

  /** Revisa TODOS antes de escribir y junta todos los problemas en un solo error. */
  private async validated(input: unknown[]): Promise<TemplateManifest[]> {
    const problems = input.flatMap((manifest) => manifestProblems(manifest));
    const manifests = input as TemplateManifest[];
    const seen = new Set<string>();
    for (const { id } of manifests) {
      if (seen.has(id)) problems.push(`${id}: id repetido en dos manifiestos`);
      seen.add(id);
    }
    const plans = new Set((await this.prisma.plan.findMany({ select: { code: true } })).map((p) => p.code));
    for (const m of manifests) {
      if (m.minPlan && !plans.has(m.minPlan)) problems.push(`${m.id}: el plan "${m.minPlan}" no existe`);
    }
    if (problems.length > 0) throw new BadRequestException({ message: 'Manifiestos invalidos: no se sincronizo nada', problems });
    return manifests;
  }
}
