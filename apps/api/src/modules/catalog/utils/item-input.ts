import { CATALOG_LIMITS, localizedProblems, type Locale } from '@app/shared';
import type { CreateItemDto, UpdateItemDto } from '../contracts/dto/item-input.dto';

/**
 * Problemas de los textos de un producto frente a los idiomas del sitio (los numeros y formatos ya los valido el DTO).
 * `partial` = actualizacion: solo se revisa lo que viene.
 */
export function itemInputProblems(dto: CreateItemDto | UpdateItemDto, locales: readonly Locale[], partial: boolean, at = ''): string[] {
  const problems: string[] = [];
  const path = (key: string) => (at ? `${at}.${key}` : key);
  if (!partial || dto.name !== undefined) problems.push(...localizedProblems(path('name'), dto.name, CATALOG_LIMITS.nameMax, true, locales));
  if (dto.description !== undefined && dto.description !== null) {
    problems.push(...localizedProblems(path('description'), dto.description, CATALOG_LIMITS.descriptionMax, false, locales));
  }
  dto.variants?.forEach((variant, i) => problems.push(...localizedProblems(path(`variants[${i}].name`), variant.name, CATALOG_LIMITS.variantNameMax, true, locales)));
  const ids = (dto.variants ?? []).map((v) => v.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) problems.push(`${path('variants')}: hay ids repetidos`);
  if (dto.images && new Set(dto.images.map((i) => i.toLowerCase())).size !== dto.images.length) problems.push(`${path('images')}: hay imagenes repetidas`);
  if (typeof dto.price === 'number' && typeof dto.compareAtPrice === 'number' && dto.compareAtPrice <= dto.price) {
    problems.push(`${path('compareAtPrice')}: debe ser mayor que el precio (es el precio "antes")`);
  }
  return problems;
}
