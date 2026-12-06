/** Un reporte de pago como lo ve el emprendedor. */
export interface PaymentReportResource {
  id: string;
  orderId: string;
  orderNumber: number;
  methodLabel: string;
  reference: string;
  amount: number;
  currency: string;
  paidOn: string;
  status: string;
  rejectionReason: string | null;
  /** URL temporal del comprobante (5 minutos); null si no subio uno. */
  proofUrl: string | null;
  createdAt: Date;
  decidedAt: Date | null;
}

export interface PaymentReportListResource {
  items: PaymentReportResource[];
  nextCursor: string | null;
}
