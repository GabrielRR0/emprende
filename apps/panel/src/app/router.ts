import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { authPages, bootSession, isAuthed } from '@/modules/auth';
import { locationsPages } from '@/modules/locations';
import { sitesPages } from '@/modules/sites';
import { guardTarget } from './guard';

export const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: authPages.login, meta: { guest: true } },
  { path: '/registro', name: 'register', component: authPages.register, meta: { guest: true } },
  { path: '/verificar', name: 'verify', component: authPages.verify, meta: { guest: true } },
  { path: '/', name: 'sites', component: sitesPages.list, meta: { auth: true } },
  { path: '/sitios/nuevo', name: 'site-new', component: sitesPages.create, meta: { auth: true } },
  { path: '/sitios/:siteId/ubicaciones', name: 'locations', component: locationsPages.list, meta: { auth: true } },
  { path: '/:rest(.*)*', redirect: '/' },
];

export const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  await bootSession();
  return guardTarget(to, isAuthed()) ?? true;
});
