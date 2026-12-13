import type { Routes } from '@nestjs/core';
import { adminApiPrefix } from '@/config';
import { AdminStatsModule } from '@/modules/admin-stats';
import { AdminUsersModule } from '@/modules/admin-users';
import { AuditModule } from '@/modules/audit';
import { PlansAdminModule } from '@/modules/plans';
import { securityRoutes } from '@/modules/security';
import { PaymentMethodsAdminModule } from '@/modules/payment-methods';
import { SettingsModule } from '@/modules/settings';
import { SitesAdminModule } from '@/modules/sites';
import { TemplatesAdminModule } from '@/modules/templates';

/**
 * Grupo /api/<prefijo>: todo exige rol ADMIN con 2FA (AdminGroup en cada controller). El prefijo sale de ADMIN_API_PREFIX
 * (en produccion no puede ser "admin": ver config/production-guard.ts), asi la URL no se adivina.
 */
export const buildAdminRoutes = (prefix: string): Routes => [
  {
    path: prefix,
    children: [
      ...securityRoutes, // /security (bloqueos) y /security/threat-model
      { path: 'audit', module: AuditModule },
      { path: 'users', module: AdminUsersModule },
      { path: 'stats', module: AdminStatsModule },
      { path: 'settings', module: SettingsModule },
      { path: 'plans', module: PlansAdminModule },
      { path: 'templates', module: TemplatesAdminModule },
      { path: 'sites', module: SitesAdminModule },
      { path: 'payment-method-types', module: PaymentMethodsAdminModule },
    ],
  },
];

export const adminRoutes: Routes = buildAdminRoutes(adminApiPrefix());
