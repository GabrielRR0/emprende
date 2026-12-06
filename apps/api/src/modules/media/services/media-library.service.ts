import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { PlanLimitsService } from '@/modules/plans';
import { DbSupport } from '@/support/db';
import type { MediaListResource, MediaResource } from '../contracts/resources';
import { BYTES_PER_MB, mediaFiles, mediaKey } from '../utils/media-keys';
import { MediaStoreService, publicMediaMb } from './media-store.service';

type Tx = DbSupport.Prisma.TransactionClient;

const PAGE = 30;
/** Firma de los comprobantes de pago: lo justo para abrirlos desde el panel. */
const PROOF_URL_SECONDS = 5 * 60;

/** Listar, borrar y comprobar imagenes de un sitio. */
@Injectable()
export class MediaLibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
    private readonly store: MediaStoreService,
  ) {}

  toResource(media: DbSupport.MediaAsset): MediaResource {
    return {
      id: media.id,
      bytes: media.bytes,
      width: media.width,
      height: media.height,
      createdAt: media.createdAt,
      urls: {
        thumb: this.store.publicUrl(mediaKey(media.id, 'thumb')),
        medium: this.store.publicUrl(mediaKey(media.id, 'medium')),
        hd: this.store.publicUrl(mediaKey(media.id, 'hd')),
      },
    };
  }

  /** Imagenes publicas del sitio, de la mas nueva a la mas vieja, por cursor (cada pagina cuesta lo mismo). */
  async list(siteId: string, after?: string): Promise<MediaListResource> {
    const rows = await this.prisma.mediaAsset.findMany({
      where: { siteId, visibility: DbSupport.MediaVisibility.PUBLIC },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE + 1,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE);
    const [usedMb, limits] = await Promise.all([publicMediaMb(this.prisma as unknown as Tx, siteId), this.limits.limitsOfSite(this.prisma as unknown as Tx, siteId)]);
    return {
      items: page.map((m) => this.toResource(m)),
      nextCursor: rows.length > PAGE ? page[page.length - 1].id : null,
      usedBytes: Math.round(usedMb * BYTES_PER_MB),
      limitMb: limits.storageMb,
    };
  }

  /**
   * Borra una imagen si nada la usa (productos o secciones del sitio). Con el sitio bloqueado: guardar una seccion o un
   * producto tambien lo bloquea, asi no se puede borrar una imagen mientras otro cambio la empieza a usar.
   */
  async remove(siteId: string, mediaId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.limits.lockSite(tx, siteId);
      const media = await tx.mediaAsset.findFirst({ where: { id: mediaId, siteId, visibility: DbSupport.MediaVisibility.PUBLIC } });
      if (!media) throw new NotFoundException('Imagen no encontrada');
      const inItems = await tx.catalogItemImage.count({ where: { mediaId } });
      const inSections = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "SiteSection" WHERE "siteId" = ${siteId} AND "content"::text ILIKE ${`%${mediaId}%`} LIMIT 1`;
      if (inItems > 0 || inSections.length > 0) {
        throw new ConflictException({ message: 'La imagen se usa en un producto o en una seccion: quitala de ahi primero', code: 'MEDIA_IN_USE' });
      }
      await tx.mediaAsset.delete({ where: { id: mediaId } });
    });
    await this.store.removeFiles(mediaFiles(mediaId, 'PUBLIC'));
  }

  /**
   * Todas las imagenes son PUBLICAS y de ESTE sitio (400 si no). Se llama dentro de la transaccion que las va a usar,
   * con el sitio ya bloqueado: productos y secciones pasan por aqui.
   */
  async assertSiteImages(tx: Tx, siteId: string, ids: readonly string[]): Promise<void> {
    const unique = [...new Set(ids.map((id) => id.toLowerCase()))];
    if (unique.length === 0) return;
    const found = await tx.mediaAsset.count({ where: { id: { in: unique }, siteId, visibility: DbSupport.MediaVisibility.PUBLIC } });
    if (found !== unique.length) throw new BadRequestException({ message: 'Alguna imagen no existe en este sitio', code: 'MEDIA_NOT_FOUND' });
  }

  /** URL temporal de un comprobante de pago (bucket privado). */
  proofUrl(mediaId: string): Promise<string> {
    return this.store.signedUrl(mediaKey(mediaId, 'hd'), PROOF_URL_SECONDS);
  }
}
