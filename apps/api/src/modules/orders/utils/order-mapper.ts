import { nextOrderStatus, PAYMENT_LIMITS, type CurrencyCode, type Locale, type LocalizedText, type OrderStatus, type StoreOrderView, type StorePaymentMethod } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { OrderSummaryResource } from '../contracts/resources';

export const orderInclude = {
  items: { orderBy: { id: 'asc' } },
  customer: true,
  location: { select: { name: true, address: true } },
  paymentReports: { orderBy: { createdAt: 'asc' } },
} satisfies DbSupport.Prisma.OrderInclude;
export type OrderFull = DbSupport.Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const day = (d: Date) => d.toISOString().slice(0, 10);

/** El comprador puede reportar un pago si el pedido esta aceptado, no hay otro reporte esperando y no paso el tope. */
export const canReport = (order: Pick<OrderFull, 'status' | 'paymentReports'>) =>
  order.status === DbSupport.OrderStatus.ACCEPTED &&
  !order.paymentReports.some((r) => r.status === DbSupport.PaymentReportStatus.SUBMITTED) &&
  order.paymentReports.length < PAYMENT_LIMITS.reportsPerOrder;

/**
 * Lo que ve el comprador en /pedido/<token>. Los metodos de cobro llegan SOLO con el pedido ACEPTADO (el llamador los
 * pide solo en ese caso); nunca el telefono ni el correo del cliente, ni notas internas mas alla del motivo.
 */
export const toStoreOrderView = (order: OrderFull, paymentMethods: StorePaymentMethod[]): StoreOrderView => ({
  number: order.number,
  status: order.status as OrderStatus,
  currency: order.currency as CurrencyCode,
  locale: order.locale as Locale,
  fulfillment: order.fulfillment,
  lines: order.items.map((l) => ({ name: l.name, variantName: l.variantName, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal })),
  subtotal: order.subtotal,
  deliveryFee: order.deliveryFee,
  total: order.total,
  location: order.location ? { name: order.location.name as unknown as LocalizedText, address: order.location.address } : null,
  deliveryAddress: order.deliveryAddress,
  paymentMethods: order.status === DbSupport.OrderStatus.ACCEPTED ? paymentMethods : [],
  payments: order.paymentReports.map((r) => ({
    id: r.id,
    methodLabel: r.methodLabel,
    reference: r.reference,
    amount: r.amount,
    paidOn: day(r.paidOn),
    status: r.status,
    rejectionReason: r.rejectionReason,
    createdAt: r.createdAt.toISOString(),
  })),
  canCancel: nextOrderStatus(order.status as OrderStatus, 'cancel', 'buyer') !== null,
  canReport: canReport(order),
  createdAt: order.createdAt.toISOString(),
});

export const toOrderSummary = (o: DbSupport.Prisma.OrderGetPayload<{ include: { customer: { select: { name: true } } } }>): OrderSummaryResource => ({
  id: o.id,
  number: o.number,
  status: o.status,
  customerName: o.customer.name,
  fulfillment: o.fulfillment,
  total: o.total,
  currency: o.currency,
  createdAt: o.createdAt,
});

export { day };
