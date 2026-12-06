import { Module } from '@nestjs/common';
import { SitesModule } from '@/modules/sites';
import { CustomersController } from './controllers/private/merchant/customers.controller';
import { CustomersService } from './services/customers.service';

/** /api/sites/:siteId/customers y CustomersService.touch para pedidos y mensajes. */
@Module({
  imports: [SitesModule],
  controllers: [CustomersController],
  providers: [CustomersService],
  exports: [CustomersService],
})
export class CustomersModule {}
