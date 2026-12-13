// Unico punto de entrada del modulo admin (administracion de la plataforma; solo rol ADMIN con 2FA).
export const adminPages = {
  layout: () => import('./components/AdminLayout.vue'),
  stats: () => import('./components/AdminStatsPage.vue'),
  sites: () => import('./components/AdminSitesPage.vue'),
  users: () => import('./components/AdminUsersPage.vue'),
  plans: () => import('./components/AdminPlansPage.vue'),
  templates: () => import('./components/AdminTemplatesPage.vue'),
  settings: () => import('./components/AdminSettingsPage.vue'),
  audit: () => import('./components/AuditPage.vue'),
};
