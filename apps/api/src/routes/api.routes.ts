import type { Routes } from '@nestjs/core';
import { adminRoutes } from './admin.routes';
import { authRoutes } from './auth.routes';
import { healthRoutes } from './health.routes';
import { plansRoutes } from './plans.routes';
import { publicRoutes } from './public.routes';
import { sitesRoutes } from './sites.routes';
import { templatesRoutes } from './templates.routes';
import { usersRoutes } from './users.routes';

/** Grupo /api: aqui se agregan los archivos de rutas de cada modulo. */
export const apiRoutes: Routes = [
  {
    path: 'api',
    children: [...healthRoutes, ...authRoutes, ...usersRoutes, ...plansRoutes, ...templatesRoutes, ...sitesRoutes, ...publicRoutes, ...adminRoutes],
  },
];
