import { SLUG_MAX } from '@app/shared';

/** Propone una direccion a partir del nombre: sin tildes, en minusculas, con guiones y dentro del largo permitido. */
export function slugFromName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX);
  return slug.replace(/-+$/g, '');
}
