import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { MAX_AMOUNT, type StoreOrderCreated } from '@app/shared';
import { CryptoService } from '@/common/crypto';
import { PrismaService } from '@/common/prisma';
import { CatalogService } from '@/modules/catalog';
import { CustomersService } from '@/modules/customers';
import { LocationsService } from '@/modules/locations';
import { PlanLimitsService } from '@/modules/plans';
import { LiveSiteService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CreateOrderDto } from '../../contracts/dto/order.dto';
import { OrderLineError, priceLines } from '../../utils/order-lines';
import { OrderNotifyService } from '../notify/order-notify.service';

/** Bytes del token del enlace /pedido/<token>: 32 bytes al azar (256 bits); en la base solo queda su sha256. */
export const ORDER_TOKEN_BYTES = 32;

/**
 * Pedido de un comprador invitado. Todo en UNA transaccion con el sitio bloqueado:
 *   productos (solo activos, visibles y del sitio) -> precios de la base -> costo de envio calculado aqui -> cliente ->
 *   numero correlativo del sitio -> pedido. Si algo falla, no queda ni el cliente ni el pedido.
 * El stock no se descuenta aqui (se revisa para avisar): se descuenta al ACEPTAR, cuando el pedido es firme.
 */
@Injectable()
export class OrderCreateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly live: LiveSiteService,
    private readonly limits: PlanLimitsService,
    private readonly catalog: CatalogService,
    private readonly locations: LocationsService,
    private readonly customers: CustomersService,
    private readonly notify: OrderNotifyService,
  ) {}

  async create(host: string, dto: CreateOrderDto): Promise<StoreOrderCreated> {
    const site = await this.live.storeByHost(host);
    const token = this.crypto.randomToken(ORDER_TOKEN_BYTES);
    const order = await this.prisma.$transaction(async (tx) => {
      // Sitio bloqueado: el numero correlativo no se repite y la moneda no cambia a mitad del pedido.
      await this.limits.lockSite(tx, site.id);
      const { currency } = await tx.site.findUniqueOrThrow({ where: { id: site.id }, select: { currency: true } });
      const items = await this.catalog.orderable(tx, site.id, [...new Set(dto.lines.map((l) => l.itemId))]);
      const { lines, subtotal } = this.priced(dto, items);

      const place = await this.fulfillment(tx, site.id, dto);
      const total = subtotal + place.deliveryFee;
      if (total > MAX_AMOUNT) throw new BadRequestException({ message: 'El total del pedido es demasiado alto', code: 'TOTAL_TOO_HIGH' });

      const customer = await this.customers.touch(tx, site.id, dto.customer, 'order');
      const last = await tx.order.findFirst({ where: { siteId: site.id }, orderBy: { number: 'desc' }, select: { number: true } });
      return tx.order.create({
        data: {
          siteId: site.id,
          number: (last?.number ?? 0) + 1,
          tokenHash: this.crypto.hashToken(token),
          customerId: customer.id,
          locale: dto.locale,
          currency,
          fulfillment: dto.fulfillment,
          ...place.fields,
          subtotal,
          deliveryFee: place.deliveryFee,
          total,
          buyerNote: dto.note?.trim() || null,
          items: { create: lines },
        },
        select: { id: true, number: true, total: true, currency: true },
      });
    });
    await this.notify.newOrder(site, order);
    return { number: order.number, token, total: order.total, currency: order.currency as StoreOrderCreated['currency'] };
  }

  private priced(dto: CreateOrderDto, items: Awaited<ReturnType<CatalogService['orderable']>>) {
    try {
      return priceLines(dto.lines, items, dto.locale);
    } catch (error) {
      if (!(error instanceof OrderLineError)) throw error;
      const body = { message: error.message, code: error.code, line: error.line };
      throw error.code === 'OUT_OF_STOCK' ? new ConflictException(body) : new BadRequestException(body);
    }
  }

  /** Retiro: la sede debe ser una de las que el sitio ofrece. Entrega: la zona y el costo salen del punto, aqui. */
  private async fulfillment(tx: DbSupport.Prisma.TransactionClient, siteId: string, dto: CreateOrderDto) {
    if (dto.fulfillment === 'PICKUP') {
      const places = await this.locations.usableLocations(tx, siteId);
      const place = places.find((l) => l.id === dto.locationId);
      if (!place) throw new BadRequestException({ message: 'Elige una sede para retirar', code: 'LOCATION_NOT_FOUND' });
      return { deliveryFee: 0, fields: { locationId: place.id } };
    }
    const delivery = dto.delivery as NonNullable<CreateOrderDto['delivery']>;
    const quote = await this.locations.quote(tx, siteId, { lat: delivery.lat, lng: delivery.lng });
    if (!quote) throw new BadRequestException({ message: 'No hacemos entregas en ese punto', code: 'DELIVERY_NOT_COVERED' });
    return {
      deliveryFee: quote.fee,
      fields: { zoneId: quote.zone.id, deliveryLat: delivery.lat, deliveryLng: delivery.lng, deliveryAddress: delivery.address.trim() },
    };
  }
}
