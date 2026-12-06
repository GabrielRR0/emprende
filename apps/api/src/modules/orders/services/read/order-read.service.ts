import { Injectable, NotFoundException } from '@nestjs/common';
import type { StoreOrderView } from '@app/shared';
import { CryptoService } from '@/common/crypto';
import { PrismaService } from '@/common/prisma';
import { MediaService } from '@/modules/media';
import { PaymentMethodsService } from '@/modules/payment-methods';
import { DbSupport } from '@/support/db';
import type { OrderListResource, OrderResource } from '../../contracts/resources';
import { day, orderInclude, toOrderSummary, toStoreOrderView, type OrderFull } from '../../utils/order-mapper';

const PAGE = 50;

/** Leer pedidos: el panel (por sitio) y el comprador (por token, acotado al sitio del Host). */
@Injectable()
export class OrderReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly paymentMethods: PaymentMethodsService,
    private readonly media: MediaService,
  ) {}

  /** Del mas nuevo al mas viejo, por cursor (cada pagina cuesta lo mismo). */
  async list(siteId: string, status: DbSupport.OrderStatus | undefined, after: string | undefined): Promise<OrderListResource> {
    const rows = await this.prisma.order.findMany({
      where: { siteId, ...(status ? { status } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      include: { customer: { select: { name: true } } },
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    return { items: page.map(toOrderSummary), nextCursor: rows.length > PAGE ? page[page.length - 1].id : null };
  }

  async one(siteId: string, orderId: string): Promise<OrderResource> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, siteId }, include: orderInclude });
    if (!order) throw new NotFoundException('Pedido no encontrado');
    return this.toResource(order);
  }

  /**
   * El pedido del token, solo si es de ESTE sitio: un token de otro sitio da el mismo 404 que uno inventado. El token
   * nunca se guarda: se busca por su sha256.
   */
  async byToken(siteId: string, token: string): Promise<OrderFull> {
    const order = await this.prisma.order.findFirst({ where: { tokenHash: this.crypto.hashToken(token), siteId }, include: orderInclude });
    if (!order) throw new NotFoundException('Pedido no encontrado');
    return order;
  }

  async publicView(siteId: string, token: string): Promise<StoreOrderView> {
    const order = await this.byToken(siteId, token);
    const methods = order.status === DbSupport.OrderStatus.ACCEPTED ? await this.paymentMethods.forOrder(this.prisma, siteId) : [];
    return toStoreOrderView(order, methods);
  }

  async toResource(order: OrderFull): Promise<OrderResource> {
    const payments = await Promise.all(
      order.paymentReports.map(async (r) => ({
        id: r.id,
        methodLabel: r.methodLabel,
        reference: r.reference,
        amount: r.amount,
        paidOn: day(r.paidOn),
        status: r.status,
        rejectionReason: r.rejectionReason,
        proofUrl: r.proofMediaId ? await this.media.proofUrl(r.proofMediaId) : null,
        createdAt: r.createdAt,
        decidedAt: r.decidedAt,
      })),
    );
    return {
      id: order.id,
      number: order.number,
      status: order.status,
      locale: order.locale,
      currency: order.currency,
      fulfillment: order.fulfillment,
      customer: { id: order.customer.id, name: order.customer.name, phone: order.customer.phone, email: order.customer.email },
      locationId: order.locationId,
      zoneId: order.zoneId,
      deliveryLat: order.deliveryLat,
      deliveryLng: order.deliveryLng,
      deliveryAddress: order.deliveryAddress,
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
      buyerNote: order.buyerNote,
      merchantNote: order.merchantNote,
      lines: order.items.map((l) => ({ itemId: l.itemId, variantId: l.variantId, name: l.name, variantName: l.variantName, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal })),
      payments,
      createdAt: order.createdAt,
      acceptedAt: order.acceptedAt,
      paidAt: order.paidAt,
      closedAt: order.closedAt,
    };
  }
}
