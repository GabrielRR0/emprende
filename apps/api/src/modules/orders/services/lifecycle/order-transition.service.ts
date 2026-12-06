import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { MAX_AMOUNT, nextOrderStatus, type OrderAction, type OrderActor, type OrderStatus } from '@app/shared';
import { DbSupport } from '@/support/db';
import { stockMoves } from '../../utils/order-lines';

type Tx = DbSupport.Prisma.TransactionClient;

export interface TransitionExtra {
  /** Solo al aceptar una entrega a domicilio: el emprendedor ajusta el envio. */
  deliveryFee?: number;
  merchantNote?: string;
}

/**
 * UNICO lugar donde un pedido cambia de estado (panel, comprador y pagos pasan por aqui). Con la fila del pedido
 * bloqueada, la transicion la decide nextOrderStatus de @app/shared; lo que no esta permitido da 409 INVALID_TRANSITION.
 * Stock: se descuenta al ACEPTAR (con las filas de stock bloqueadas en orden fijo; si no alcanza, 409 OUT_OF_STOCK y
 * no cambia nada) y se devuelve si se cancela un pedido que ya lo habia tomado.
 */
@Injectable()
export class OrderTransitionService {
  async apply(tx: Tx, siteId: string, orderId: string, action: OrderAction, actor: OrderActor, extra: TransitionExtra = {}) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Order" WHERE "id" = ${orderId} AND "siteId" = ${siteId} FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Pedido no encontrado');
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    const next = nextOrderStatus(order.status as OrderStatus, action, actor);
    if (!next) {
      throw new ConflictException({ message: `No se puede ${ACTION_LABEL[action]} un pedido en estado ${order.status}`, code: 'INVALID_TRANSITION', status: order.status });
    }

    const now = new Date();
    const data: DbSupport.Prisma.OrderUpdateInput = { status: next as DbSupport.OrderStatus };
    if (extra.merchantNote !== undefined) data.merchantNote = extra.merchantNote.trim() || null;

    if (action === 'accept') {
      await this.takeStock(tx, order.items);
      data.stockTaken = true;
      data.acceptedAt = now;
      if (extra.deliveryFee !== undefined) {
        if (order.fulfillment !== DbSupport.OrderFulfillment.DELIVERY) {
          throw new BadRequestException({ message: 'Solo las entregas a domicilio tienen costo de envio', code: 'NOT_A_DELIVERY' });
        }
        const total = order.subtotal + extra.deliveryFee;
        if (total > MAX_AMOUNT) throw new BadRequestException({ message: 'El total del pedido es demasiado alto', code: 'TOTAL_TOO_HIGH' });
        data.deliveryFee = extra.deliveryFee;
        data.total = total;
      }
    } else if (action === 'markPaid') {
      data.paidAt = now;
    }
    if (next === 'CANCELLED' && order.stockTaken) {
      await this.returnStock(tx, order.items);
      data.stockTaken = false;
    }
    if (next === 'REJECTED' || next === 'CANCELLED' || next === 'DELIVERED') data.closedAt = now;

    return tx.order.update({ where: { id: orderId }, data });
  }

  /**
   * Descuenta con un UPDATE condicional por fila (stock suficiente o sin control): si alguna no alcanza, se lanza y la
   * transaccion completa se deshace (no queda descontado a medias). La base tiene ademas CHECK (stock >= 0).
   */
  private async takeStock(tx: Tx, lines: Array<{ itemId: string | null; variantId: string | null; quantity: number; name: string }>) {
    const moves = stockMoves(lines);
    for (const [id, quantity] of moves.variants) {
      const changed = await tx.$executeRaw`UPDATE "CatalogVariant" SET "stock" = "stock" - ${quantity} WHERE "id" = ${id} AND "stock" IS NOT NULL AND "stock" >= ${quantity}`;
      if (changed === 0 && (await this.tracked(tx, 'variant', id))) this.outOfStock(lines.find((l) => l.variantId === id)?.name);
    }
    for (const [id, quantity] of moves.items) {
      const changed = await tx.$executeRaw`UPDATE "CatalogItem" SET "stock" = "stock" - ${quantity} WHERE "id" = ${id} AND "stock" IS NOT NULL AND "stock" >= ${quantity}`;
      if (changed === 0 && (await this.tracked(tx, 'item', id))) this.outOfStock(lines.find((l) => l.itemId === id && !l.variantId)?.name);
    }
  }

  /** Devuelve lo tomado. Si el producto ya no existe o dejo de controlar stock, no hay nada que devolver. */
  private async returnStock(tx: Tx, lines: Array<{ itemId: string | null; variantId: string | null; quantity: number }>) {
    const moves = stockMoves(lines);
    for (const [id, quantity] of moves.variants) {
      await tx.$executeRaw`UPDATE "CatalogVariant" SET "stock" = "stock" + ${quantity} WHERE "id" = ${id} AND "stock" IS NOT NULL`;
    }
    for (const [id, quantity] of moves.items) {
      await tx.$executeRaw`UPDATE "CatalogItem" SET "stock" = "stock" + ${quantity} WHERE "id" = ${id} AND "stock" IS NOT NULL`;
    }
  }

  /** ¿La fila existe y controla stock? (si no existe o es null, no hay nada que descontar). La lee bloqueada. */
  private async tracked(tx: Tx, kind: 'item' | 'variant', id: string): Promise<boolean> {
    const rows =
      kind === 'item'
        ? await tx.$queryRaw<Array<{ stock: number | null }>>`SELECT "stock" FROM "CatalogItem" WHERE "id" = ${id} FOR UPDATE`
        : await tx.$queryRaw<Array<{ stock: number | null }>>`SELECT "stock" FROM "CatalogVariant" WHERE "id" = ${id} FOR UPDATE`;
    return rows.length > 0 && rows[0].stock !== null;
  }

  private outOfStock(name: string | undefined): never {
    throw new ConflictException({ message: `No hay stock suficiente de "${name ?? 'un producto'}"`, code: 'OUT_OF_STOCK' });
  }
}

const ACTION_LABEL: Record<OrderAction, string> = {
  accept: 'aceptar',
  reject: 'rechazar',
  cancel: 'cancelar',
  markPaid: 'marcar como pagado',
  ship: 'enviar',
  deliver: 'entregar',
};
