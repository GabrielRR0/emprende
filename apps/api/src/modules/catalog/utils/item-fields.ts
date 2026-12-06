import { ValidateBy } from 'class-validator';
import { CATALOG_LIMITS, isItemSlug } from '@app/shared';

/** Slug de producto: minusculas, numeros y guiones (hasta 60). */
export const IsItemSlugValue = () =>
  ValidateBy({
    name: 'isItemSlug',
    validator: {
      validate: (value: unknown) => isItemSlug(value),
      defaultMessage: () => `slug: minusculas, numeros y guiones (hasta ${CATALOG_LIMITS.slugMax})`,
    },
  });
