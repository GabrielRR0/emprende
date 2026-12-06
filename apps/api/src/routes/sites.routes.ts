import type { Routes } from '@nestjs/core';
import { CatalogModule } from '@/modules/catalog';
import { CustomersModule } from '@/modules/customers';
import { LeadsModule } from '@/modules/leads';
import { LocationsModule } from '@/modules/locations';
import { MediaModule } from '@/modules/media';
import { OrdersModule } from '@/modules/orders';
import { PaymentMethodsModule } from '@/modules/payment-methods';
import { PaymentsModule } from '@/modules/payments';
import { SiteContentModule } from '@/modules/site-content';
import { SitesModule } from '@/modules/sites';

/** /api/sites (sitios del emprendedor) y lo que cuelga de cada sitio: contenido, imagenes, catalogo, sedes, pedidos... */
export const sitesRoutes: Routes = [
  {
    path: 'sites',
    module: SitesModule,
    children: [
      { path: ':siteId/content', module: SiteContentModule },
      { path: ':siteId/media', module: MediaModule },
      { path: ':siteId/catalog', module: CatalogModule },
      { path: ':siteId/locations', module: LocationsModule },
      { path: ':siteId/customers', module: CustomersModule },
      { path: ':siteId/payment-methods', module: PaymentMethodsModule },
      { path: ':siteId/orders', module: OrdersModule },
      { path: ':siteId/payments', module: PaymentsModule },
      { path: ':siteId/leads', module: LeadsModule },
    ],
  },
];
