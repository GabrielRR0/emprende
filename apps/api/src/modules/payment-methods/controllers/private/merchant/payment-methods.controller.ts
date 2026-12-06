import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CreatePaymentMethodDto, PaymentMethodParamsDto, PaymentSiteParamsDto, UpdatePaymentMethodDto } from '@/modules/payment-methods/contracts/dto/payment-method.dto';
import type { PaymentMethodListResource, PaymentMethodResource, PaymentTypeListResource } from '@/modules/payment-methods/contracts/resources';
import { PaymentMethodsService } from '@/modules/payment-methods/services/payment-methods.service';

/** Metodos de cobro del sitio (/api/sites/:siteId/payment-methods). Solo su dueno; los datos viajan descifrados solo aqui. */
@MerchantGroup()
@ApiTags('sitios / metodos de cobro')
@Controller()
export class PaymentMethodsController {
  constructor(private readonly paymentMethodsService: PaymentMethodsService) {}

  /** Tipos disponibles y sus campos (para armar el formulario). */
  @Get('types')
  types(): Promise<PaymentTypeListResource> {
    return this.paymentMethodsService.types();
  }

  @Get()
  list(@Param() params: PaymentSiteParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<PaymentMethodListResource> {
    return this.paymentMethodsService.list(user, params.siteId, ctx);
  }

  @Post()
  create(
    @Param() params: PaymentSiteParamsDto,
    @Body() dto: CreatePaymentMethodDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<PaymentMethodResource> {
    return this.paymentMethodsService.create(user, params.siteId, dto, ctx);
  }

  @Patch(':methodId')
  update(
    @Param() params: PaymentMethodParamsDto,
    @Body() dto: UpdatePaymentMethodDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<PaymentMethodResource> {
    return this.paymentMethodsService.update(user, params.siteId, params.methodId, dto, ctx);
  }

  @HttpCode(204)
  @Delete(':methodId')
  remove(@Param() params: PaymentMethodParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<void> {
    return this.paymentMethodsService.remove(user, params.siteId, params.methodId, ctx);
  }
}
