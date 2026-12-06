import { Body, Controller, Param, Post, Query, UploadedFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StoreOrderView } from '@app/shared';
import { ClientIp, RequireHumanCheck, SitesServer } from '@/common/security/decorators';
import { PublicGroup } from '@/common/security/groups';
import { UploadImage, type UploadedImage } from '@/modules/media';
import { OrderHostQueryDto, OrderTokenParamsDto } from '@/modules/orders';
import { CreatePaymentReportDto } from '@/modules/payments/contracts/dto/payment-report.dto';
import { PaymentsService } from '@/modules/payments/services/payments.service';

/** Reporte de pago del comprador (/api/public/payments/:token), via apps/sites. Turnstile y limite de subidas. */
@PublicGroup()
@SitesServer()
@ApiTags('publico')
@Controller()
export class PublicPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @RequireHumanCheck()
  @UploadImage(4)
  @Post(':token')
  report(
    @Param() params: OrderTokenParamsDto,
    @Query() query: OrderHostQueryDto,
    @Body() dto: CreatePaymentReportDto,
    @UploadedFile() file: UploadedImage | undefined,
    @ClientIp() ip: string,
  ): Promise<StoreOrderView> {
    return this.paymentsService.report(query.host, params.token, dto, file, ip);
  }
}
