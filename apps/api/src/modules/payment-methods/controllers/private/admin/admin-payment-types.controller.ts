import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { AdminGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CreatePaymentTypeDto, PaymentTypeParamsDto, UpdatePaymentTypeDto } from '@/modules/payment-methods/contracts/dto/payment-method.dto';
import type { PaymentTypeListResource, PaymentTypeResource } from '@/modules/payment-methods/contracts/resources';
import { PaymentTypesAdminService } from '@/modules/payment-methods/services/payment-types-admin.service';

/** Catalogo de tipos de metodo de cobro (/api/<admin>/payment-method-types). Se audita dentro del service. */
@AdminGroup()
@ApiTags('admin / tipos de cobro')
@Controller()
export class AdminPaymentTypesController {
  constructor(private readonly paymentTypesService: PaymentTypesAdminService) {}

  @Get()
  list(): Promise<PaymentTypeListResource> {
    return this.paymentTypesService.list();
  }

  @Post()
  create(@Body() dto: CreatePaymentTypeDto, @CurrentUser() admin: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<PaymentTypeResource> {
    return this.paymentTypesService.create(dto, admin, ctx);
  }

  @Patch(':code')
  update(
    @Param() params: PaymentTypeParamsDto,
    @Body() dto: UpdatePaymentTypeDto,
    @CurrentUser() admin: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<PaymentTypeResource> {
    return this.paymentTypesService.update(params.code, dto, admin, ctx);
  }
}
