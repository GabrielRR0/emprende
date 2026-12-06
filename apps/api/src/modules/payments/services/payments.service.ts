import { Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import type { UploadedImage } from '@/modules/media';
import { DbSupport } from '@/support/db';
import type { CreatePaymentReportDto } from '../contracts/dto/payment-report.dto';
import { PaymentReportService } from './payment-report.service';
import { PaymentReviewService } from './payment-review.service';

/** Fachada del modulo: los controllers solo hablan con este service. */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly reports: PaymentReportService,
    private readonly review: PaymentReviewService,
  ) {}

  report(host: string, token: string, dto: CreatePaymentReportDto, file: UploadedImage | undefined, ip: string) {
    return this.reports.report(host, token, dto, file, ip);
  }
  list(user: AuthUserContext, siteId: string, status: DbSupport.PaymentReportStatus | undefined, after: string | undefined, ctx: RequestContext) {
    return this.review.list(user, siteId, status, after, ctx);
  }
  confirm(user: AuthUserContext, siteId: string, reportId: string, ctx: RequestContext) {
    return this.review.confirm(user, siteId, reportId, ctx);
  }
  reject(user: AuthUserContext, siteId: string, reportId: string, reason: string, ctx: RequestContext) {
    return this.review.reject(user, siteId, reportId, reason, ctx);
  }
}
