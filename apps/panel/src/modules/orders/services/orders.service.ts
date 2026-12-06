import type { OrderStatus } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de OrderResource / OrderSummaryResource / PaymentReportResource del API (modules/orders y modules/payments). */
export interface OrderSummary {
  id: string;
  number: number;
  status: OrderStatus;
  customerName: string;
  fulfillment: 'PICKUP' | 'DELIVERY';
  total: number;
  currency: string;
  createdAt: string;
}
export interface OrderLine {
  itemId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}
export interface OrderPayment {
  id: string;
  methodLabel: string;
  reference: string;
  amount: number;
  paidOn: string;
  status: 'SUBMITTED' | 'CONFIRMED' | 'REJECTED';
  rejectionReason: string | null;
  /** Enlace temporal (5 minutos) al comprobante. */
  proofUrl: string | null;
  createdAt: string;
}
export interface Order extends Omit<OrderSummary, 'customerName'> {
  customer: { id: string; name: string; phone: string | null; email: string | null };
  deliveryAddress: string | null;
  subtotal: number;
  deliveryFee: number;
  buyerNote: string | null;
  merchantNote: string | null;
  lines: OrderLine[];
  payments: OrderPayment[];
  acceptedAt: string | null;
  paidAt: string | null;
  closedAt: string | null;
}
export interface OrderList {
  items: OrderSummary[];
  nextCursor: string | null;
}
export type OrderAction = 'accept' | 'reject' | 'cancel' | 'ship' | 'deliver';

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}`;
const query = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
  const text = q.toString();
  return text ? `?${text}` : '';
};

export const ordersService = {
  list: (siteId: string, status?: OrderStatus, after?: string) => api<OrderList>(`${base(siteId)}/orders${query({ status, after })}`),
  one: (siteId: string, id: string) => api<Order>(`${base(siteId)}/orders/${encodeURIComponent(id)}`),
  /** Cada accion es una transicion de estado; el API revisa que se pueda desde el estado actual. */
  act: (siteId: string, id: string, action: OrderAction, body: { deliveryFee?: number; merchantNote?: string } = {}) =>
    api<Order>(`${base(siteId)}/orders/${encodeURIComponent(id)}/${action}`, { method: 'POST', json: body }),
  confirmPayment: (siteId: string, reportId: string) => api<unknown>(`${base(siteId)}/payments/${encodeURIComponent(reportId)}/confirm`, { method: 'POST', json: {} }),
  rejectPayment: (siteId: string, reportId: string, reason: string) => api<unknown>(`${base(siteId)}/payments/${encodeURIComponent(reportId)}/reject`, { method: 'POST', json: { reason } }),
};
