import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/common/prisma';
import { STORAGE_PROVIDER, type StorageProvider } from '@/common/storage';
import { PlanLimitsService } from '@/modules/plans';
import { DbSupport } from '@/support/db';
import { ImagesSupport } from '@/support/images';
import { BYTES_PER_MB, mediaFiles } from '../utils/media-keys';

type Tx = DbSupport.Prisma.TransactionClient;

/** Espacio usado por las imagenes publicas del sitio (MB), contado con la transaccion que va a escribir. */
export async function publicMediaMb(tx: Tx, siteId: string): Promise<number> {
  const { _sum } = await tx.mediaAsset.aggregate({ where: { siteId, visibility: DbSupport.MediaVisibility.PUBLIC }, _sum: { bytes: true } });
  return (_sum.bytes ?? 0) / BYTES_PER_MB;
}

/**
 * Guarda una imagen ya revisada. Orden (nada queda a medias):
 *   1. sharp la decodifica y la vuelve a codificar FUERA de la transaccion (cuesta CPU; no se tiene el sitio bloqueado);
 *   2. se suben las variantes al almacenamiento;
 *   3. en una transaccion se bloquea el sitio, se revisa el espacio del plan (solo las PUBLICAS cuentan: los
 *      comprobantes de pago los sube el comprador y estan topados por pedido) y se crea la fila;
 *   4. si 2 o 3 fallan, se borran los archivos ya subidos.
 */
@Injectable()
export class MediaStoreService {
  private readonly logger = new Logger(MediaStoreService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesSupport.Service,
    private readonly limits: PlanLimitsService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async store(siteId: string, buffer: Buffer, visibility: DbSupport.MediaVisibility): Promise<DbSupport.MediaAsset> {
    const image = await this.images.process(buffer);
    const id = randomUUID();
    const files = mediaFiles(id, visibility).map((file) => ({ ...file, data: image[file.variant] }));
    const bytes = files.reduce((sum, file) => sum + file.data.length, 0);
    const written: typeof files = [];
    try {
      for (const file of files) {
        await this.storage.put(file.bucket, file.key, file.data, 'image/webp');
        written.push(file);
      }
      return await this.prisma.$transaction(async (tx) => {
        if (visibility === DbSupport.MediaVisibility.PUBLIC) {
          await this.limits.assertCanAdd(tx, siteId, 'storageMb', (t) => publicMediaMb(t, siteId), bytes / BYTES_PER_MB);
        }
        return tx.mediaAsset.create({ data: { id, siteId, visibility, bytes, width: image.width, height: image.height } });
      });
    } catch (error) {
      await this.removeFiles(written);
      throw error;
    }
  }

  /** Borra la fila y sus archivos (lo usa quien subio un comprobante y despues no pudo guardar el reporte). */
  async discard(media: Pick<DbSupport.MediaAsset, 'id' | 'visibility'>): Promise<void> {
    await this.prisma.mediaAsset.deleteMany({ where: { id: media.id } });
    await this.removeFiles(mediaFiles(media.id, media.visibility));
  }

  /** Si el almacenamiento falla al borrar, la fila ya no existe: se registra y no se corta la operacion del usuario. */
  async removeFiles(files: Array<{ bucket: 'public' | 'private'; key: string }>): Promise<void> {
    for (const bucket of ['public', 'private'] as const) {
      const keys = files.filter((f) => f.bucket === bucket).map((f) => f.key);
      if (keys.length === 0) continue;
      await this.storage.delete(bucket, keys).catch((error: Error) => this.logger.warn(`No se pudieron borrar ${keys.join(', ')}: ${error.message}`));
    }
  }

  publicUrl(key: string): string {
    return this.storage.publicUrl(key);
  }

  signedUrl(key: string, seconds: number): Promise<string> {
    return this.storage.signedUrl(key, seconds);
  }
}
