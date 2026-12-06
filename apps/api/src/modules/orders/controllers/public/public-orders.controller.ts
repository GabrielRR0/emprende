import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { StoreOrderCreated, StoreOrderView } from '@app/shared';
import { ClientIp, RequireHumanCheck, SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { limitPerMinute, RATE_LIMITS } from '@/common/security/rate-limits';
import { CreateOrderDto, OrderHostQueryDto, OrderTokenParamsDto } from '@/modules/orders/contracts/dto/order.dto';
import { OrdersService } from '@/modules/orders/services/orders.service';

/**
 * Pedidos del comprador invitado (/api/public/orders), via apps/sites. Crear exige Turnstile y tiene limite estricto
 * por IP del visitante. El token del enlace es el unico acceso al pedido (y solo en el sitio del Host).
 */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller()
export class PublicOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @RequireHumanCheck()
  @Throttle(limitPerMinute(RATE_LIMITS.sensitive))
  @Post()
  create(@Query() query: OrderHostQueryDto, @Body() dto: CreateOrderDto): Promise<StoreOrderCreated> {
    return this.ordersService.create(query.host, dto);
  }

  @Get(':token')
  view(@Param() params: OrderTokenParamsDto, @Query() query: OrderHostQueryDto): Promise<StoreOrderView> {
    return this.ordersService.publicView(query.host, params.token);
  }

  @Throttle(limitPerMinute(RATE_LIMITS.sensitive))
  @HttpCode(200)
  @Post(':token/cancel')
  cancel(@Param() params: OrderTokenParamsDto, @Query() query: OrderHostQueryDto, @ClientIp() ip: string): Promise<StoreOrderView> {
    return this.ordersService.buyerCancel(query.host, params.token, ip);
  }
}
