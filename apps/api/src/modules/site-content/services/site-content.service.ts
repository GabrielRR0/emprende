import { Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { SiteContentReadService } from './site-content-read.service';
import { SiteContentWriteService } from './site-content-write.service';

/** Fachada del modulo: el controller solo habla con este service. */
@Injectable()
export class SiteContentService {
  constructor(
    private readonly reader: SiteContentReadService,
    private readonly writer: SiteContentWriteService,
  ) {}

  read(user: AuthUserContext, siteId: string, ctx: RequestContext) {
    return this.reader.read(user, siteId, ctx);
  }
  saveSection(user: AuthUserContext, siteId: string, pageKey: string, sectionKey: string, content: Record<string, unknown>, ctx: RequestContext) {
    return this.writer.saveSection(user, siteId, pageKey, sectionKey, content, ctx);
  }
  setPageEnabled(user: AuthUserContext, siteId: string, pageKey: string, enabled: boolean, ctx: RequestContext) {
    return this.writer.setPageEnabled(user, siteId, pageKey, enabled, ctx);
  }
}
