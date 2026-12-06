import { Transform } from 'class-transformer';
import { ValidateBy } from 'class-validator';
import { DEFAULT_LOCALE, isLocale, normalizeSlug, slugProblem } from '@app/shared';

/** Recorta espacios de un texto. */
export const Trim = () => Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

/** Slug valido (reglas y reservados de @app/shared), ya en minusculas. No mira si esta tomado: eso lo dice la base. */
export const IsSiteSlug = () => (target: object, key: string) => {
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? normalizeSlug(value) : value))(target, key);
  ValidateBy({
    name: 'isSiteSlug',
    validator: {
      validate: (value: unknown) => typeof value === 'string' && slugProblem(value) === null,
      defaultMessage: (args) => (typeof args?.value === 'string' ? (slugProblem(args.value) ?? '') : 'El nombre del sitio debe ser texto'),
    },
  })(target, key);
};

/** Idiomas del sitio: solo los conocidos, sin repetir, y siempre con el espanol (idioma principal). */
export const IsSiteLocales = () =>
  ValidateBy({
    name: 'isSiteLocales',
    validator: {
      validate: (value: unknown) =>
        Array.isArray(value) && value.every(isLocale) && new Set(value).size === value.length && value.includes(DEFAULT_LOCALE),
      defaultMessage: () => 'Idiomas: "es" siempre, y opcionalmente "en", sin repetir',
    },
  });
