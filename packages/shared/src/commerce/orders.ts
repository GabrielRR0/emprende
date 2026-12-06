/**
 * Estados de un pedido y quien puede moverlo. UNICO lugar donde se decide una transicion: el API lo consulta dentro de la
 * transaccion, con la fila del pedido bloqueada.
 *   PENDING      el comprador lo pidio; el emprendedor aun no responde
 *   ACCEPTED     aceptado: el comprador ve los metodos de cobro y puede reportar su pago
 *   REJECTED     el emprendedor no puede atenderlo
 *   PAID         el emprendedor confirmo un reporte de pago
 *   IN_DELIVERY  en camino (o listo para retirar)
 *   DELIVERED    entregado
 *   CANCELLED    cancelado (por el comprador antes de aceptar, o por el emprendedor despues)
 */
export const ORDER_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'PAID', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderActor = 'merchant' | 'buyer' | 'payment';
export type OrderAction = 'accept' | 'reject' | 'cancel' | 'markPaid' | 'ship' | 'deliver';

const TRANSITIONS: Record<OrderAction, { from: readonly OrderStatus[]; to: OrderStatus; by: readonly OrderActor[] }> = {
  accept: { from: ['PENDING'], to: 'ACCEPTED', by: ['merchant'] },
  reject: { from: ['PENDING'], to: 'REJECTED', by: ['merchant'] },
  cancel: { from: ['PENDING', 'ACCEPTED'], to: 'CANCELLED', by: ['merchant', 'buyer'] },
  markPaid: { from: ['ACCEPTED'], to: 'PAID', by: ['payment'] },
  ship: { from: ['PAID'], to: 'IN_DELIVERY', by: ['merchant'] },
  deliver: { from: ['PAID', 'IN_DELIVERY'], to: 'DELIVERED', by: ['merchant'] },
};

/** El estado al que lleva la accion, o null si no se permite desde `from` para ese actor. */
export function nextOrderStatus(from: OrderStatus, action: OrderAction, actor: OrderActor): OrderStatus | null {
  const rule = TRANSITIONS[action];
  if (!rule || !rule.by.includes(actor) || !rule.from.includes(from)) return null;
  // El comprador solo cancela lo que aun no fue aceptado.
  if (actor === 'buyer' && action === 'cancel' && from !== 'PENDING') return null;
  return rule.to;
}

/** Estados en que el pedido ya no cambia. */
export const FINAL_ORDER_STATUSES: readonly OrderStatus[] = ['REJECTED', 'DELIVERED', 'CANCELLED'];

/** Los datos de cobro del emprendedor solo se muestran al comprador con el pedido aceptado y sin pagar. */
export const showsPaymentMethods = (status: OrderStatus): boolean => status === 'ACCEPTED';

/** Topes de un pedido. */
export const ORDER_LIMITS = { lines: 30, quantity: 99, noteMax: 500 } as const;
