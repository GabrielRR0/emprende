import type { OrderStatus } from '@app/shared';

/** Clase de la etiqueta de color de cada estado de pedido (verde = bien, violeta = en curso, gris = cerrado sin venta). */
export const statusChip = (status: OrderStatus): string =>
  status === 'PAID' || status === 'DELIVERED' ? 'chip-ok' : status === 'ACCEPTED' || status === 'IN_DELIVERY' || status === 'PENDING' ? 'chip-accent' : '';
