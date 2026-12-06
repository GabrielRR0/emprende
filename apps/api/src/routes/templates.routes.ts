import type { Routes } from '@nestjs/core';
import { TemplatesModule } from '@/modules/templates';

export const templatesRoutes: Routes = [{ path: 'templates', module: TemplatesModule }];
