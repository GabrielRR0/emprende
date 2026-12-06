import { DEFAULT_LOCALE, type Locale } from '@app/shared';
import type { Translate } from './types';

/** Diccionario plano o anidado de textos fijos ({ "contacto": { "titulo": "..." } }). */
export type Dictionary = { [key: string]: string | Dictionary };
export type Dictionaries = Partial<Record<Locale, Dictionary>>;

const lookup = (dict: Dictionary | undefined, key: string): string | undefined => {
  let node: string | Dictionary | undefined = dict;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
};

/**
 * Traductor de una pagina: primero la plantilla en el idioma pedido, luego la comun en ese idioma, luego las dos en
 * espanol. Si no existe en ningun lado devuelve la clave (asi se nota en la vista previa, y template:check lo detecta).
 * {nombre} se reemplaza con vars.nombre.
 */
export function createT(locale: Locale, template: Dictionaries, common: Dictionaries): Translate {
  return (key, vars) => {
    const found =
      lookup(template[locale], key) ?? lookup(common[locale], key) ?? lookup(template[DEFAULT_LOCALE], key) ?? lookup(common[DEFAULT_LOCALE], key) ?? key;
    return vars ? found.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : found;
  };
}

/** Todas las claves de un diccionario ("a.b.c"), para comparar es/en. */
export function dictionaryKeys(dict: Dictionary, prefix = ''): string[] {
  return Object.entries(dict).flatMap(([key, value]) => (typeof value === 'string' ? [`${prefix}${key}`] : dictionaryKeys(value, `${prefix}${key}.`)));
}
