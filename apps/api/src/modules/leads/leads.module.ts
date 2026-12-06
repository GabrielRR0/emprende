import { Module } from '@nestjs/common';
import { CustomersModule } from '@/modules/customers';
import { SitesModule } from '@/modules/sites';
import { LeadsController } from './controllers/private/merchant/leads.controller';
import { PublicLeadsController } from './controllers/public/public-leads.controller';
import { LeadsService } from './services/leads.service';

/** /api/sites/:siteId/leads (dueno). */
@Module({ imports: [SitesModule, CustomersModule], controllers: [LeadsController], providers: [LeadsService] })
export class LeadsModule {}

/** /api/public/leads (apps/sites). */
@Module({ imports: [SitesModule, CustomersModule], controllers: [PublicLeadsController], providers: [LeadsService] })
export class LeadsPublicModule {}
