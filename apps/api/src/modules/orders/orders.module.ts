import { Module } from '@nestjs/common';
import { CatalogModule } from '@/modules/catalog';
import { CustomersModule } from '@/modules/customers';
import { LocationsModule } from '@/modules/locations';
import { MediaModule } from '@/modules/media';
import { PaymentMethodsModule } from '@/modules/payment-methods';
import { PlansModule } from '@/modules/plans';
import { SecurityModule } from '@/modules/security';
import { SitesModule } from '@/modules/sites';
import { OrdersController } from './controllers/private/merchant/orders.controller';
import { PublicOrdersController } from './controllers/public/public-orders.controller';
import { OrderCreateService } from './services/checkout/order-create.service';
import { OrderTransitionService } from './services/lifecycle/order-transition.service';
import { OrderNotifyService } from './services/notify/order-notify.service';
import { OrdersService } from './services/orders.service';
import { OrderReadService } from './services/read/order-read.service';

/** /api/sites/:siteId/orders (dueno) y OrdersService para pagos. */
@Module({
  imports: [SitesModule, PlansModule, CatalogModule, LocationsModule, CustomersModule, PaymentMethodsModule, MediaModule, SecurityModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderCreateService, OrderTransitionService, OrderReadService, OrderNotifyService],
  exports: [OrdersService],
})
export class OrdersModule {}

/** /api/public/orders (apps/sites). */
@Module({
  imports: [OrdersModule],
  controllers: [PublicOrdersController],
})
export class OrdersPublicModule {}
