import type { Routes } from '@nestjs/core';
import { CatalogPublicModule } from '@/modules/catalog';
import { LeadsPublicModule } from '@/modules/leads';
import { LocationsPublicModule } from '@/modules/locations';
import { OrdersPublicModule } from '@/modules/orders';
import { PaymentsPublicModule } from '@/modules/payments';
import { PublicModule } from '@/modules/public';

/** /api/public: lo que consumen los sitios publicos (apps/sites). */
export const publicRoutes: Routes = [
  {
    path: 'public',
    module: PublicModule,
    children: [
      { path: 'catalog', module: CatalogPublicModule },
      { path: 'delivery', module: LocationsPublicModule },
      { path: 'orders', module: OrdersPublicModule },
      { path: 'payments', module: PaymentsPublicModule },
      { path: 'leads', module: LeadsPublicModule },
    ],
  },
];
