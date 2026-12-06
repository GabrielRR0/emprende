import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import type { SetTemplateFlagsDto } from '../../contracts/dto/set-template-flags.dto';
import type { AdminTemplateResource } from '../../contracts/resources';
import { TemplateCatalogService } from '../catalog/template-catalog.service';

/** Decisiones del admin (activa, destacada). Solo este service las escribe; el sync nunca. Se audita con @Audit. */
@Injectable()
export class TemplateFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: TemplateCatalogService,
  ) {}

  async set(id: string, dto: SetTemplateFlagsDto): Promise<AdminTemplateResource> {
    const { count } = await this.prisma.template.updateMany({ where: { id }, data: { active: dto.active, featured: dto.featured } });
    if (count === 0) throw new NotFoundException('Plantilla no encontrada');
    return this.catalog.adminOne(id);
  }
}
