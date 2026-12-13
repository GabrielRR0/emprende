import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { accountPages } from '@/modules/account';
import { adminPages } from '@/modules/admin';
import { authPages, bootSession, isAdmin, isAuthed } from '@/modules/auth';
import { catalogPages } from '@/modules/catalog';
import { customersPages } from '@/modules/customers';
import { locationsPages } from '@/modules/locations';
import { ordersPages } from '@/modules/orders';
import { paymentsPages } from '@/modules/payments';
import { planPages } from '@/modules/plan';
import { sitesPages } from '@/modules/sites';
import { guardTarget } from './guard';

export const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: authPages.login, meta: { guest: true } },
  { path: '/registro', name: 'register', component: authPages.register, meta: { guest: true } },
  { path: '/verificar', name: 'verify', component: authPages.verify, meta: { guest: true } },
  { path: '/', name: 'sites', component: sitesPages.list, meta: { auth: true } },
  { path: '/seguridad', name: 'security', component: accountPages.security, meta: { auth: true } },
  { path: '/sitios/nuevo', name: 'site-new', component: sitesPages.create, meta: { auth: true } },
  {
    path: '/sitios/:siteId',
    component: sitesPages.workspace,
    meta: { auth: true },
    children: [
      { path: '', redirect: (to) => ({ name: 'summary', params: to.params }) },
      { path: 'inicio', name: 'summary', component: sitesPages.summary },
      { path: 'contenido', name: 'content', component: catalogPages.content },
      {
        path: 'productos',
        children: [
          { path: '', name: 'products', component: catalogPages.list },
          { path: 'nuevo', name: 'product-new', component: catalogPages.form },
          { path: ':itemId', name: 'product-edit', component: catalogPages.form },
        ],
      },
      {
        path: 'pedidos',
        children: [
          { path: '', name: 'orders', component: ordersPages.list },
          { path: ':orderId', name: 'order', component: ordersPages.detail },
        ],
      },
      { path: 'clientes', name: 'clients', component: customersPages.list },
      { path: 'cobros', name: 'payments', component: paymentsPages.list },
      { path: 'plan', name: 'plan', component: planPages.mine },
      { path: 'plantilla', name: 'template', component: sitesPages.template },
      { path: 'ubicaciones', name: 'locations', component: locationsPages.list },
      { path: 'ajustes', name: 'settings', component: sitesPages.settings },
    ],
  },
  {
    path: '/admin',
    component: adminPages.layout,
    meta: { auth: true, admin: true },
    children: [
      { path: '', redirect: { name: 'admin-stats' } },
      { path: 'resumen', name: 'admin-stats', component: adminPages.stats },
      { path: 'sitios', name: 'admin-sites', component: adminPages.sites },
      { path: 'usuarios', name: 'admin-users', component: adminPages.users },
      { path: 'planes', name: 'admin-plans', component: adminPages.plans },
      { path: 'plantillas', name: 'admin-templates', component: adminPages.templates },
      { path: 'ajustes', name: 'admin-settings', component: adminPages.settings },
      { path: 'auditoria', name: 'admin-audit', component: adminPages.audit },
    ],
  },
  { path: '/:rest(.*)*', redirect: '/' },
];

export const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  await bootSession();
  return guardTarget(to, isAuthed(), isAdmin()) ?? true;
});
