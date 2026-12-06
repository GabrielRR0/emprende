import type { Routes } from '@nestjs/core';
import { PlansModule } from '@/modules/plans';

export const plansRoutes: Routes = [{ path: 'plans', module: PlansModule }];
