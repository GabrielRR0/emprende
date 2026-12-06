import { Module } from '@nestjs/common';
import { PlansModule } from '@/modules/plans';
import { SecurityModule } from '@/modules/security';
import { SitesModule } from '@/modules/sites';
import { AdminPaymentTypesController } from './controllers/private/admin/admin-payment-types.controller';
import { PaymentMethodsController } from './controllers/private/merchant/payment-methods.controller';
import { PaymentMethodsService } from './services/payment-methods.service';
import { PaymentTypesAdminService } from './services/payment-types-admin.service';

/** /api/sites/:siteId/payment-methods y PaymentMethodsService para pedidos y pagos. */
@Module({
  imports: [SitesModule, PlansModule, SecurityModule],
  controllers: [PaymentMethodsController],
  providers: [PaymentMethodsService],
  exports: [PaymentMethodsService],
})
export class PaymentMethodsModule {}

/** /api/<admin>/payment-method-types. */
@Module({
  controllers: [AdminPaymentTypesController],
  providers: [PaymentTypesAdminService],
})
export class PaymentMethodsAdminModule {}
