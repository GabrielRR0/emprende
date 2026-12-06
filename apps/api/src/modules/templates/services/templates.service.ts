import { Injectable } from '@nestjs/common';
import type { TemplateCategory } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { SetTemplateFlagsDto } from '../contracts/dto/set-template-flags.dto';
import { TemplateCatalogService } from './catalog/template-catalog.service';
import { TemplateFlagsService } from './management/template-flags.service';
import { TemplateSyncService } from './sync/template-sync.service';

/** Fachada del modulo: controllers, el comando de sync y otros modulos (sites) solo hablan con este service. */
@Injectable()
export class TemplatesService {
  constructor(
    private readonly catalog: TemplateCatalogService,
    private readonly flags: TemplateFlagsService,
    private readonly syncer: TemplateSyncService,
  ) {}

  list(category?: TemplateCategory) {
    return this.catalog.list(category);
  }
  detail(id: string) {
    return this.catalog.detail(id);
  }
  adminList() {
    return this.catalog.adminList();
  }
  setFlags(id: string, dto: SetTemplateFlagsDto) {
    return this.flags.set(id, dto);
  }
  sync(manifests: unknown[]) {
    return this.syncer.sync(manifests);
  }
  usable(tx: DbSupport.Prisma.TransactionClient, templateId: string, category: TemplateCategory, plan: Pick<DbSupport.Plan, 'rank'>) {
    return this.catalog.usable(tx, templateId, category, plan);
  }
}
