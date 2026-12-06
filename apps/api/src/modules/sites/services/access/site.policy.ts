import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext } from '@/common/security/types';
import type { ResourcePolicy } from '@/modules/security';
import { DbSupport } from '@/support/db';

/**
 * Pertenencia de un sitio para OwnershipService.
 *   view, edit -> solo su dueno
 * Ni otro emprendedor ni el admin por las rutas del panel: quien no es dueno recibe 404 (no se confirma que el id existe).
 * El admin gestiona sitios por sus propias rutas (/api/<admin>/sites).
 */
@Injectable()
export class SitePolicy implements ResourcePolicy<DbSupport.Site> {
  readonly resource = 'Site';
  readonly notFound = 'Sitio no encontrado';

  constructor(private readonly prisma: PrismaService) {}

  find(id: string) {
    return this.prisma.site.findUnique({ where: { id } });
  }

  can(user: AuthUserContext, site: DbSupport.Site, action: string): boolean {
    if (action !== 'view' && action !== 'edit') return false;
    return site.ownerId === user.id;
  }
}
