import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { SitesService } from '@/modules/sites';
import { ThreatModelService } from '@/modules/security';
import { DbSupport } from '@/support/db';
import type { MediaListResource, MediaResource } from '../contracts/resources';
import { MediaLibraryService } from './media-library.service';
import { MediaStoreService } from './media-store.service';

type Tx = DbSupport.Prisma.TransactionClient;

/** Un archivo recibido por multer (lo minimo que se usa). */
export interface UploadedImage {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
}

/** Fachada del modulo: el controller y los otros modulos (catalogo, contenido, pagos) solo hablan con este service. */
@Injectable()
export class MediaService {
  constructor(
    private readonly store: MediaStoreService,
    private readonly library: MediaLibraryService,
    private readonly sites: SitesService,
    private readonly threats: ThreatModelService,
    private readonly audit: AuditService,
  ) {}

  async upload(user: AuthUserContext, siteId: string, file: UploadedImage | undefined, ctx: RequestContext): Promise<MediaResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const media = await this.storeChecked(siteId, file, DbSupport.MediaVisibility.PUBLIC, { userId: user.id, ip: ctx.ip, roles: user.roles });
    await this.audit.log({ action: 'media.uploaded', userId: user.id, resource: 'MediaAsset', resourceId: media.id, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { siteId, bytes: media.bytes } });
    return this.library.toResource(media);
  }

  async list(user: AuthUserContext, siteId: string, after: string | undefined, ctx: RequestContext): Promise<MediaListResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    return this.library.list(siteId, after);
  }

  async remove(user: AuthUserContext, siteId: string, mediaId: string, ctx: RequestContext): Promise<void> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    await this.library.remove(siteId, mediaId);
    await this.audit.log({ action: 'media.deleted', userId: user.id, resource: 'MediaAsset', resourceId: mediaId, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { siteId } });
  }

  /** Comprobante de pago que sube un comprador: privado, revisado igual que cualquier otra imagen. */
  storeProof(siteId: string, file: UploadedImage | undefined, ip: string) {
    return this.storeChecked(siteId, file, DbSupport.MediaVisibility.PRIVATE, { ip });
  }

  discard(media: Pick<DbSupport.MediaAsset, 'id' | 'visibility'>) {
    return this.store.discard(media);
  }

  assertSiteImages(tx: Tx, siteId: string, ids: readonly string[]) {
    return this.library.assertSiteImages(tx, siteId, ids);
  }

  proofUrl(mediaId: string) {
    return this.library.proofUrl(mediaId);
  }

  private async storeChecked(siteId: string, file: UploadedImage | undefined, visibility: DbSupport.MediaVisibility, subject: { userId?: string; ip: string; roles?: DbSupport.Role[] }) {
    if (!file?.buffer?.length) throw new BadRequestException('Envia la imagen en el campo "file"');
    await this.threats.inspectFiles([{ buffer: file.buffer, filename: file.originalname, mimetype: file.mimetype }], subject);
    return this.store.store(siteId, file.buffer, visibility);
  }
}
