import { Injectable } from '@nestjs/common';
import type { OrderAction, OrderActor, StoreOrderView } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { LiveSiteService, SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { AcceptOrderDto, CloseOrderDto, CreateOrderDto } from '../contracts/dto/order.dto';
import type { OrderResource } from '../contracts/resources';
import { OrderCreateService } from './checkout/order-create.service';
import { OrderTransitionService, type TransitionExtra } from './lifecycle/order-transition.service';
import { OrderReadService } from './read/order-read.service';

type Tx = DbSupport.Prisma.TransactionClient;

/** Fachada del modulo: controllers y el modulo de pagos solo hablan con este service. */
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly creator: OrderCreateService,
    private readonly transitions: OrderTransitionService,
    private readonly reader: OrderReadService,
    private readonly sites: SitesService,
    private readonly live: LiveSiteService,
    private readonly audit: AuditService,
  ) {}

  // --- comprador (por Host + token) ---
  create(host: string, dto: CreateOrderDto) {
    return this.creator.create(host, dto);
  }
  async publicView(host: string, token: string): Promise<StoreOrderView> {
    const site = await this.live.storeByHost(host);
    return this.reader.publicView(site.id, token);
  }
  async buyerCancel(host: string, token: string, ip: string): Promise<StoreOrderView> {
    const site = await this.live.storeByHost(host);
    const order = await this.reader.byToken(site.id, token);
    await this.prisma.$transaction((tx) => this.transitions.apply(tx, site.id, order.id, 'cancel', 'buyer'));
    await this.audit.log({ action: 'orders.cancelled_by_buyer', resource: 'Order', resourceId: order.id, ip, metadata: { siteId: site.id } });
    return this.reader.publicView(site.id, token);
  }
  /** El pedido del token en este sitio (lo usa el modulo de pagos para el reporte del comprador). */
  orderForToken(siteId: string, token: string) {
    return this.reader.byToken(siteId, token);
  }

  // --- emprendedor ---
  async list(user: AuthUserContext, siteId: string, status: DbSupport.OrderStatus | undefined, after: string | undefined, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.list(siteId, status, after);
  }
  async one(user: AuthUserContext, siteId: string, orderId: string, ctx: RequestContext) {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.reader.one(siteId, orderId);
  }
  accept(user: AuthUserContext, siteId: string, orderId: string, dto: AcceptOrderDto, ctx: RequestContext) {
    return this.merchantAction(user, siteId, orderId, 'accept', dto, ctx);
  }
  reject(user: AuthUserContext, siteId: string, orderId: string, dto: CloseOrderDto, ctx: RequestContext) {
    return this.merchantAction(user, siteId, orderId, 'reject', dto, ctx);
  }
  cancel(user: AuthUserContext, siteId: string, orderId: string, dto: CloseOrderDto, ctx: RequestContext) {
    return this.merchantAction(user, siteId, orderId, 'cancel', dto, ctx);
  }
  ship(user: AuthUserContext, siteId: string, orderId: string, ctx: RequestContext) {
    return this.merchantAction(user, siteId, orderId, 'ship', {}, ctx);
  }
  deliver(user: AuthUserContext, siteId: string, orderId: string, ctx: RequestContext) {
    return this.merchantAction(user, siteId, orderId, 'deliver', {}, ctx);
  }

  /** Transicion dentro de una transaccion ajena (confirmar un pago marca el pedido como pagado en la misma). */
  applyInTx(tx: Tx, siteId: string, orderId: string, action: OrderAction, actor: OrderActor) {
    return this.transitions.apply(tx, siteId, orderId, action, actor);
  }

  private async merchantAction(user: AuthUserContext, siteId: string, orderId: string, action: OrderAction, extra: TransitionExtra, ctx: RequestContext): Promise<OrderResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const order = await this.prisma.$transaction((tx) => this.transitions.apply(tx, siteId, orderId, action, 'merchant', extra));
    await this.audit.log({ action: `orders.${action}`, userId: user.id, resource: 'Order', resourceId: orderId, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { siteId, status: order.status } });
    return this.reader.one(siteId, orderId);
  }
}
