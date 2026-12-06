import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { CustomersService } from '@/modules/customers';
import { LiveSiteService, SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CreateLeadDto } from '../contracts/dto/lead.dto';
import type { LeadListResource, LeadResource } from '../contracts/resources';

const PAGE = 50;

const toResource = (l: DbSupport.Lead): LeadResource => ({
  id: l.id,
  customerId: l.customerId,
  name: l.name,
  email: l.email,
  phone: l.phone,
  message: l.message,
  locale: l.locale,
  read: l.readAt !== null,
  createdAt: l.createdAt,
});

/**
 * Mensajes del formulario de contacto. El visitante entra por apps/sites (Turnstile + limite por su IP); el sitio sale
 * del Host. El mensaje y el cliente se guardan juntos: si falla uno, no queda el otro.
 */
@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveSiteService,
    private readonly customers: CustomersService,
    private readonly sites: SitesService,
    private readonly audit: AuditService,
  ) {}

  async create(host: string, dto: CreateLeadDto, ip: string): Promise<void> {
    const site = await this.live.byHost(host);
    const lead = await this.prisma.$transaction(async (tx) => {
      const customer = await this.customers.touch(tx, site.id, { name: dto.name, phone: dto.phone, email: dto.email }, 'lead');
      return tx.lead.create({
        data: { siteId: site.id, customerId: customer.id, name: dto.name.trim(), email: dto.email?.trim().toLowerCase() || null, phone: dto.phone?.trim() || null, message: dto.message.trim(), locale: dto.locale },
        select: { id: true },
      });
    });
    await this.audit.log({ action: 'leads.created', resource: 'Lead', resourceId: lead.id, ip, metadata: { siteId: site.id } });
  }

  async list(user: AuthUserContext, siteId: string, after: string | undefined, ctx: RequestContext): Promise<LeadListResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    const rows = await this.prisma.lead.findMany({
      where: { siteId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    const unread = await this.prisma.lead.count({ where: { siteId, readAt: null } });
    return { items: page.map(toResource), nextCursor: rows.length > PAGE ? page[page.length - 1].id : null, unread };
  }

  async setRead(user: AuthUserContext, siteId: string, leadId: string, read: boolean, ctx: RequestContext): Promise<LeadResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const { count } = await this.prisma.lead.updateMany({ where: { id: leadId, siteId }, data: { readAt: read ? new Date() : null } });
    if (count === 0) throw new NotFoundException('Mensaje no encontrado');
    return toResource(await this.prisma.lead.findUniqueOrThrow({ where: { id: leadId } }));
  }
}
