import { Module } from '@nestjs/common';
import { RouterModule } from '@nestjs/core';
import { CacheSupport } from './support/cache';
import { CryptoModule } from './common/crypto';
import { ImagesSupport } from './support/images';
import { MailSupport } from './support/mail';
import { TurnstileSupport } from './support/turnstile';
import { PrismaModule } from './common/prisma';
import { GlobalGuardsModule } from './common/security/global-guards.module';
import { StorageModule } from './common/storage';
import { ConfigModule } from './config';
import { AdminStatsModule } from './modules/admin-stats';
import { AdminUsersModule } from './modules/admin-users';
import { AuditModule } from './modules/audit';
import { AuthModule } from './modules/auth';
import { CatalogModule, CatalogPublicModule } from './modules/catalog';
import { CustomersModule } from './modules/customers';
import { LeadsModule, LeadsPublicModule } from './modules/leads';
import { LocationsModule, LocationsPublicModule } from './modules/locations';
import { MediaModule } from './modules/media';
import { OrdersModule, OrdersPublicModule } from './modules/orders';
import { PaymentMethodsAdminModule, PaymentMethodsModule } from './modules/payment-methods';
import { PaymentsModule, PaymentsPublicModule } from './modules/payments';
import { HealthModule } from './modules/health/health.module';
import { PlansAdminModule, PlansModule } from './modules/plans';
import { PublicModule } from './modules/public';
import { SecurityModule } from './modules/security';
import { SettingsModule } from './modules/settings';
import { SiteContentModule } from './modules/site-content';
import { SitesAdminModule, SitesModule } from './modules/sites';
import { TemplatesAdminModule, TemplatesModule } from './modules/templates';
import { UsersModule } from './modules/users';
import { appRoutes } from './routes';

@Module({
  imports: [
    // Infraestructura comun
    ConfigModule,
    PrismaModule,
    CryptoModule,
    CacheSupport.Module,
    MailSupport.Module,
    TurnstileSupport.Module,
    StorageModule,
    ImagesSupport.Module,
    // Modulos de negocio
    AuditModule,
    SecurityModule,
    AuthModule,
    UsersModule,
    AdminStatsModule,
    AdminUsersModule,
    SettingsModule,
    HealthModule,
    PlansModule,
    PlansAdminModule,
    TemplatesModule,
    TemplatesAdminModule,
    SitesModule,
    SitesAdminModule,
    SiteContentModule,
    MediaModule,
    CatalogModule,
    CatalogPublicModule,
    LocationsModule,
    LocationsPublicModule,
    CustomersModule,
    PaymentMethodsModule,
    PaymentMethodsAdminModule,
    OrdersModule,
    OrdersPublicModule,
    PaymentsModule,
    PaymentsPublicModule,
    LeadsModule,
    LeadsPublicModule,
    PublicModule,
    // Guards globales y rutas
    GlobalGuardsModule,
    RouterModule.register(appRoutes),
  ],
})
export class AppModule {}
