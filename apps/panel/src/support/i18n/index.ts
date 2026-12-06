import { createI18n } from 'vue-i18n';
import en from './en';
import es from './es';

export type Messages = typeof es;
const STORAGE_KEY = 'panel.locale';

/** Idioma inicial: el guardado, o el del navegador si es uno de los dos, o espanol. */
export function initialLocale(stored: string | null, browser: string): 'es' | 'en' {
  if (stored === 'es' || stored === 'en') return stored;
  return browser.toLowerCase().startsWith('en') ? 'en' : 'es';
}

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale(typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY), typeof navigator === 'undefined' ? 'es' : navigator.language),
  fallbackLocale: 'es',
  messages: { es, en },
});

export function setLocale(locale: 'es' | 'en') {
  i18n.global.locale.value = locale;
  localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.lang = locale;
}

/** Texto de un error del API: por su codigo estable; si no hay, el mensaje del API (en espanol); si no, uno generico. */
export function errorMessage(error: unknown): string {
  const t = i18n.global.t;
  const te = i18n.global.te;
  const e = error as { code?: string; message?: string; status?: number };
  if (e?.code && te(`errors.${e.code}`)) return t(`errors.${e.code}`);
  if (e?.status && e.status > 0 && e.status < 500 && e.message) return e.message;
  return t('errors.generic');
}
