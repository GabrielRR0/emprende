import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { MediaService } from '@/modules/media';
import { OrdersService } from '@/modules/orders';
import { SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { PaymentReportListResource, PaymentReportResource } from '../contracts/resources';

const PAGE = 50;
const include = { order: { select: { number: true, currency: true } } } satisfies DbSupport.Prisma.PaymentReportInclude;
type ReportRow = DbSupport.Prisma.PaymentReportGetPayload<{ include: typeof include }>;

/**
 * El emprendedor revisa los reportes: confirmar marca el pedido como PAGADO en la misma transaccion (si el pedido ya no
 * esta aceptado, no se confirma nada); rechazar deja el pedido aceptado para que el comprador vuelva a reportar.
 * La fila del reporte se bloquea primero: dos clics a la vez no confirman dos veces.
 */
@Injectable()
export class PaymentReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
    private readonly orders: OrdersService,
    private readonly media: MediaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUserContext, siteId: string, status: DbSupport.PaymentReportStatus | undefined, after: string | undefined, ctx: RequestContext): Promise<PaymentReportListResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    const rows = await this.prisma.paymentReport.findMany({
      where: { siteId, ...(status ? { status } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      include,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    return { items: await Promise.all(page.map((r) => this.toResource(r))), nextCursor: rows.length > PAGE ? page[page.length - 1].id : null };
  }

  async confirm(user: AuthUserContext, siteId: string, reportId: string, ctx: RequestContext): Promise<PaymentReportResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const report = await this.prisma.$transaction(async (tx) => {
      const current = await this.lockSubmitted(tx, siteId, reportId);
      await this.orders.applyInTx(tx, siteId, current.orderId, 'markPaid', 'payment');
      return tx.paymentReport.update({
        where: { id: reportId },
        data: { status: DbSupport.PaymentReportStatus.CONFIRMED, decidedAt: new Date(), decidedById: user.id },
        include,
      });
    });
    await this.log('payments.confirmed', user, reportId, ctx, { siteId, orderId: report.orderId });
    return this.toResource(report);
  }

  async reject(user: AuthUserContext, siteId: string, reportId: string, reason: string, ctx: RequestContext): Promise<PaymentReportResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const report = await this.prisma.$transaction(async (tx) => {
      await this.lockSubmitted(tx, siteId, reportId);
      return tx.paymentReport.update({
        where: { id: reportId },
        data: { status: DbSupport.PaymentReportStatus.REJECTED, rejectionReason: reason.trim(), decidedAt: new Date(), decidedById: user.id },
        include,
      });
    });
    await this.log('payments.rejected', user, reportId, ctx, { siteId, orderId: report.orderId });
    return this.toResource(report);
  }

  private async lockSubmitted(tx: DbSupport.Prisma.TransactionClient, siteId: string, reportId: string) {
    const rows = await tx.$queryRaw<Array<{ orderId: string; status: string }>>`
      SELECT "orderId", "status"::text AS "status" FROM "PaymentReport" WHERE "id" = ${reportId} AND "siteId" = ${siteId} FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Reporte no encontrado');
    if (rows[0].status !== DbSupport.PaymentReportStatus.SUBMITTED) {
      throw new ConflictException({ message: 'Este reporte ya fue revisado', code: 'PAYMENT_ALREADY_DECIDED' });
    }
    return rows[0];
  }

  private async toResource(r: ReportRow): Promise<PaymentReportResource> {
    return {
      id: r.id,
      orderId: r.orderId,
      orderNumber: r.order.number,
      methodLabel: r.methodLabel,
      reference: r.reference,
      amount: r.amount,
      currency: r.order.currency,
      paidOn: r.paidOn.toISOString().slice(0, 10),
      status: r.status,
      rejectionReason: r.rejectionReason,
      proofUrl: r.proofMediaId ? await this.media.proofUrl(r.proofMediaId) : null,
      createdAt: r.createdAt,
      decidedAt: r.decidedAt,
    };
  }

  private log(action: string, user: AuthUserContext, reportId: string, ctx: RequestContext, metadata: unknown) {
    return this.audit.log({ action, userId: user.id, resource: 'PaymentReport', resourceId: reportId, ip: ctx.ip, userAgent: ctx.userAgent, metadata });
  }
}
