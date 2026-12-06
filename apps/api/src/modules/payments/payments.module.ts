import { Module } from '@nestjs/common';
import { MediaModule } from '@/modules/media';
import { OrdersModule } from '@/modules/orders';
import { PaymentMethodsModule } from '@/modules/payment-methods';
import { SitesModule } from '@/modules/sites';
import { PaymentsController } from './controllers/private/merchant/payments.controller';
import { PublicPaymentsController } from './controllers/public/public-payments.controller';
import { PaymentReportService } from './services/payment-report.service';
import { PaymentReviewService } from './services/payment-review.service';
import { PaymentsService } from './services/payments.service';

const imports = [SitesModule, OrdersModule, PaymentMethodsModule, MediaModule];
const providers = [PaymentsService, PaymentReportService, PaymentReviewService];

/** /api/sites/:siteId/payments (dueno). */
@Module({ imports, controllers: [PaymentsController], providers })
export class PaymentsModule {}

/** /api/public/payments (apps/sites). */
@Module({ imports, controllers: [PublicPaymentsController], providers })
export class PaymentsPublicModule {}
