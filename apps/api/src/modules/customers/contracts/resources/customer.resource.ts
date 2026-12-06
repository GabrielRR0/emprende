/** Un cliente del emprendedor, armado solo con sus pedidos y mensajes (no hay cuentas de comprador). */
export interface CustomerResource {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  ordersCount: number;
  leadsCount: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

export interface CustomerListResource {
  items: CustomerResource[];
  nextCursor: string | null;
}

export interface CustomerOrderSummary {
  id: string;
  number: number;
  status: string;
  total: number;
  currency: string;
  createdAt: Date;
}

export interface CustomerDetailResource extends CustomerResource {
  /** Ultimos pedidos (hasta 20). */
  orders: CustomerOrderSummary[];
}
