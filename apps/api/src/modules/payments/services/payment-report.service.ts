import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PAYMENT_LIMITS, referenceKey, type StoreOrderView } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { AuditService } from '@/modules/audit';
import { MediaService, type UploadedImage } from '@/modules/media';
import { OrdersService } from '@/modules/orders';
import { PaymentMethodsService } from '@/modules/payment-methods';
import { LiveSiteService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CreatePaymentReportDto } from '../contracts/dto/payment-report.dto';
import { parsePaidOn } from '../utils/paid-on';

const DUPLICATE = { message: 'Esa referencia de pago ya fue reportada', code: 'DUPLICATE_REFERENCE' } as const;
const isUniqueViolation = (error: unknown) => error instanceof DbSupport.Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Reporte de pago del comprador. Orden:
 *   1. validaciones baratas (sitio, token, fecha) y el comprobante (si viene) se guarda como imagen PRIVADA;
 *   2. en una transaccion con el pedido BLOQUEADO: pedido ACEPTADO, sin otro reporte esperando, bajo el tope, metodo
 *      activo del sitio y referencia no usada antes con ese metodo en el sitio;
 *   3. si 2 falla, se borra el comprobante (no queda huerfano ni cuenta espacio).
 * La referencia repetida tiene dos defensas: la consulta con el pedido bloqueado y el indice unico parcial de la base
 * ("PaymentReport_site_method_reference_key"), que frena dos envios simultaneos de pedidos distintos.
 */
@Injectable()
export class PaymentReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveSiteService,
    private readonly orders: OrdersService,
    private readonly methods: PaymentMethodsService,
    private readonly media: MediaService,
    private readonly audit: AuditService,
  ) {}

  async report(host: string, token: string, dto: CreatePaymentReportDto, file: UploadedImage | undefined, ip: string): Promise<StoreOrderView> {
    const site = await this.live.storeByHost(host);
    const order = await this.orders.orderForToken(site.id, token);
    const paidOn = parsePaidOn(dto.paidOn);
    if (!paidOn) throw new BadRequestException({ message: 'La fecha del pago no es valida', code: 'INVALID_PAID_ON' });
    const key = referenceKey(dto.reference);
    if (key.length < 3) throw new BadRequestException({ message: 'La referencia es muy corta', code: 'INVALID_REFERENCE' });
    if (order.status !== DbSupport.OrderStatus.ACCEPTED) throw this.notAccepted();

    const proof = file ? await this.media.storeProof(site.id, file, ip) : null;
    try {
      const report = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;
        const current = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { status: true, paymentReports: { select: { status: true } } } });
        if (current.status !== DbSupport.OrderStatus.ACCEPTED) throw this.notAccepted();
        if (current.paymentReports.some((r) => r.status === DbSupport.PaymentReportStatus.SUBMITTED)) {
          throw new ConflictException({ message: 'Ya enviaste un pago: espera a que el vendedor lo revise', code: 'PAYMENT_PENDING' });
        }
        if (current.paymentReports.length >= PAYMENT_LIMITS.reportsPerOrder) {
          throw new ConflictException({ message: 'Este pedido ya tiene demasiados reportes de pago', code: 'TOO_MANY_REPORTS' });
        }
        const method = await this.methods.forReport(tx, site.id, dto.methodId);
        const duplicate = await tx.paymentReport.findFirst({
          where: { siteId: site.id, methodRef: method.id, referenceKey: key, status: { not: DbSupport.PaymentReportStatus.REJECTED } },
          select: { id: true },
        });
        if (duplicate) throw new ConflictException(DUPLICATE);
        return tx.paymentReport.create({
          data: {
            siteId: site.id,
            orderId: order.id,
            methodId: method.id,
            methodRef: method.id,
            methodLabel: method.label,
            reference: dto.reference.trim(),
            referenceKey: key,
            amount: dto.amount,
            paidOn,
            proofMediaId: proof?.id ?? null,
          },
          select: { id: true },
        });
      });
      await this.audit.log({ action: 'payments.reported', resource: 'PaymentReport', resourceId: report.id, ip, metadata: { siteId: site.id, orderId: order.id } });
    } catch (error) {
      if (proof) await this.media.discard(proof);
      if (isUniqueViolation(error)) throw new ConflictException(DUPLICATE);
      throw error;
    }
    return this.orders.publicView(host, token);
  }

  private notAccepted() {
    return new ConflictException({ message: 'Este pedido no esta esperando un pago', code: 'ORDER_NOT_ACCEPTED' });
  }
}
