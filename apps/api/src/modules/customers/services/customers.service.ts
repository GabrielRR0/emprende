import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { contactKey } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CustomerDetailResource, CustomerListResource, CustomerResource } from '../contracts/resources';

type Tx = DbSupport.Prisma.TransactionClient;
const PAGE = 50;

export interface ContactInput {
  name: string;
  phone?: string | null;
  email?: string | null;
}

const toResource = (c: DbSupport.Customer): CustomerResource => ({
  id: c.id,
  name: c.name,
  phone: c.phone,
  email: c.email,
  ordersCount: c.ordersCount,
  leadsCount: c.leadsCount,
  firstSeenAt: c.firstSeenAt,
  lastSeenAt: c.lastSeenAt,
});

/**
 * Clientes de cada sitio, armados solos desde pedidos y mensajes. Se reconoce a la misma persona por su telefono (o
 * su correo si no dejo telefono): ver contactKey de @app/shared. El ultimo contacto actualiza nombre y datos.
 */
@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
  ) {}

  /** Lo llaman pedidos y mensajes DENTRO de su transaccion: si el pedido falla, no queda un cliente suelto. */
  async touch(tx: Tx, siteId: string, contact: ContactInput, source: 'order' | 'lead'): Promise<DbSupport.Customer> {
    const key = contactKey(contact.phone, contact.email);
    if (!key) throw new BadRequestException({ message: 'Deja un telefono o un correo para poder responderte', code: 'CONTACT_REQUIRED' });
    const now = new Date();
    const data = { name: contact.name.trim().slice(0, 80), phone: contact.phone?.trim() || null, email: contact.email?.trim().toLowerCase() || null };
    const counter = source === 'order' ? { ordersCount: { increment: 1 } } : { leadsCount: { increment: 1 } };
    return tx.customer.upsert({
      where: { siteId_contactKey: { siteId, contactKey: key } },
      create: { siteId, contactKey: key, ...data, ordersCount: source === 'order' ? 1 : 0, leadsCount: source === 'lead' ? 1 : 0, firstSeenAt: now, lastSeenAt: now },
      // Un dato vacio no borra el que ya se tenia (quien escribio solo su telefono no pierde su correo).
      update: { name: data.name, phone: data.phone ?? undefined, email: data.email ?? undefined, lastSeenAt: now, ...counter },
    });
  }

  /** Del contacto mas reciente al mas antiguo, por cursor. */
  async list(user: AuthUserContext, siteId: string, after: string | undefined, q: string | undefined, ctx: RequestContext): Promise<CustomerListResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    const search = q?.trim();
    const rows = await this.prisma.customer.findMany({
      where: {
        siteId,
        ...(search
          ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }, { email: { contains: search, mode: 'insensitive' } }] }
          : {}),
      },
      orderBy: [{ lastSeenAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    return { items: page.map(toResource), nextCursor: rows.length > PAGE ? page[page.length - 1].id : null };
  }

  async one(user: AuthUserContext, siteId: string, customerId: string, ctx: RequestContext): Promise<CustomerDetailResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, siteId },
      include: { orders: { orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, number: true, status: true, total: true, currency: true, createdAt: true } } },
    });
    if (!customer) throw new NotFoundException('Cliente no encontrado');
    const { orders, ...rest } = customer;
    return { ...toResource(rest as DbSupport.Customer), orders };
  }
}
