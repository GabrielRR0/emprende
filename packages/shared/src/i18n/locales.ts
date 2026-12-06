/** Idiomas de la plataforma: el espanol es el principal y siempre esta; el ingles es opcional. */
export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

/** Un texto en los dos idiomas. `es` es obligatorio; si falta `en`, se muestra el espanol. */
export interface LocalizedText {
  es: string;
  en?: string;
}

export const isLocale = (value: unknown): value is Locale => typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
