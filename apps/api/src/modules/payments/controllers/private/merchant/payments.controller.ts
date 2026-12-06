import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { ListPaymentReportsQueryDto, PaymentReportParamsDto, PaymentsSiteParamsDto, RejectPaymentDto } from '@/modules/payments/contracts/dto/payment-report.dto';
import type { PaymentReportListResource, PaymentReportResource } from '@/modules/payments/contracts/resources';
import { PaymentsService } from '@/modules/payments/services/payments.service';

/** Reportes de pago del sitio (/api/sites/:siteId/payments). Solo su dueno. */
@MerchantGroup()
@ApiTags('sitios / pagos')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  list(
    @Param() params: PaymentsSiteParamsDto,
    @Query() query: ListPaymentReportsQueryDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<PaymentReportListResource> {
    return this.paymentsService.list(user, params.siteId, query.status, query.after, ctx);
  }

  @HttpCode(200)
  @Post(':reportId/confirm')
  confirm(@Param() params: PaymentReportParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<PaymentReportResource> {
    return this.paymentsService.confirm(user, params.siteId, params.reportId, ctx);
  }

  @HttpCode(200)
  @Post(':reportId/reject')
  reject(
    @Param() params: PaymentReportParamsDto,
    @Body() dto: RejectPaymentDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<PaymentReportResource> {
    return this.paymentsService.reject(user, params.siteId, params.reportId, dto.reason, ctx);
  }
}
