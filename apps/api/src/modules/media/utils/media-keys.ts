import type { StorageBucket } from '@/common/storage';

/** Variantes publicas de una imagen del sitio. El nombre es el id: jamas se usa el nombre que mando el usuario. */
export const PUBLIC_VARIANTS = ['thumb', 'medium', 'hd'] as const;
export type PublicVariant = (typeof PUBLIC_VARIANTS)[number];

/**
 * Donde se guarda cada archivo de una imagen:
 *   PUBLIC  -> bucket publico  media/<id>/thumb.webp | medium.webp | hd.webp  (lo que pinta _compartido/ui/Image en los sitios)
 *   PRIVATE -> bucket privado  media/<id>/hd.webp                            (comprobantes de pago; solo URL firmada)
 */
export const mediaKey = (id: string, variant: PublicVariant) => `media/${id}/${variant}.webp`;

export function mediaFiles(id: string, visibility: 'PUBLIC' | 'PRIVATE'): Array<{ bucket: StorageBucket; key: string; variant: PublicVariant }> {
  if (visibility === 'PRIVATE') return [{ bucket: 'private', key: mediaKey(id, 'hd'), variant: 'hd' }];
  return PUBLIC_VARIANTS.map((variant) => ({ bucket: 'public' as const, key: mediaKey(id, variant), variant }));
}

export const BYTES_PER_MB = 1024 * 1024;
