import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AcceptOrderDto, CloseOrderDto, ListOrdersQueryDto, OrderParamsDto, OrderSiteParamsDto } from '@/modules/orders/contracts/dto/order.dto';
import type { OrderListResource, OrderResource } from '@/modules/orders/contracts/resources';
import { OrdersService } from '@/modules/orders/services/orders.service';

/** Pedidos del sitio (/api/sites/:siteId/orders). Solo su dueno. Cada accion es una transicion de estado. */
@MerchantGroup()
@ApiTags('sitios / pedidos')
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  list(
    @Param() params: OrderSiteParamsDto,
    @Query() query: ListOrdersQueryDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<OrderListResource> {
    return this.ordersService.list(user, params.siteId, query.status, query.after, ctx);
  }

  @Get(':orderId')
  one(@Param() params: OrderParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.one(user, params.siteId, params.orderId, ctx);
  }

  @HttpCode(200)
  @Post(':orderId/accept')
  accept(@Param() params: OrderParamsDto, @Body() dto: AcceptOrderDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.accept(user, params.siteId, params.orderId, dto, ctx);
  }

  @HttpCode(200)
  @Post(':orderId/reject')
  reject(@Param() params: OrderParamsDto, @Body() dto: CloseOrderDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.reject(user, params.siteId, params.orderId, dto, ctx);
  }

  @HttpCode(200)
  @Post(':orderId/cancel')
  cancel(@Param() params: OrderParamsDto, @Body() dto: CloseOrderDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.cancel(user, params.siteId, params.orderId, dto, ctx);
  }

  @HttpCode(200)
  @Post(':orderId/ship')
  ship(@Param() params: OrderParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.ship(user, params.siteId, params.orderId, ctx);
  }

  @HttpCode(200)
  @Post(':orderId/deliver')
  deliver(@Param() params: OrderParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<OrderResource> {
    return this.ordersService.deliver(user, params.siteId, params.orderId, ctx);
  }
}
