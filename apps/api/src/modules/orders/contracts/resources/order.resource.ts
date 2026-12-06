/** Una linea del pedido, copiada al momento de pedir (no cambia si despues cambia el producto). */
export interface OrderLineResource {
  itemId: string | null;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderPaymentResource {
  id: string;
  methodLabel: string;
  reference: string;
  amount: number;
  paidOn: string;
  status: string;
  rejectionReason: string | null;
  /** URL temporal del comprobante (5 minutos); null si no subio uno. */
  proofUrl: string | null;
  createdAt: Date;
  decidedAt: Date | null;
}

/** Un pedido como lo ve el emprendedor en su panel. */
export interface OrderResource {
  id: string;
  number: number;
  status: string;
  locale: string;
  currency: string;
  fulfillment: string;
  customer: { id: string; name: string; phone: string | null; email: string | null };
  locationId: string | null;
  zoneId: string | null;
  deliveryLat: number | null;
  deliveryLng: number | null;
  deliveryAddress: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  buyerNote: string | null;
  merchantNote: string | null;
  lines: OrderLineResource[];
  payments: OrderPaymentResource[];
  createdAt: Date;
  acceptedAt: Date | null;
  paidAt: Date | null;
  closedAt: Date | null;
}

export interface OrderSummaryResource {
  id: string;
  number: number;
  status: string;
  customerName: string;
  fulfillment: string;
  total: number;
  currency: string;
  createdAt: Date;
}

export interface OrderListResource {
  items: OrderSummaryResource[];
  nextCursor: string | null;
}
