import type { LocalizedText } from '../i18n/locales';

/**
 * Campos de un tipo de metodo de cobro (transferencia, pago movil, Zelle...). El admin edita el catalogo de tipos; el
 * emprendedor llena estos campos para su metodo y el API los valida aqui antes de cifrarlos.
 */
export interface PaymentFieldSpec {
  key: string;
  label: LocalizedText;
  type: 'text' | 'email' | 'phone';
  max: number;
  required: boolean;
}

export const PAYMENT_LIMITS = {
  fieldsPerType: 12,
  fieldMax: 300,
  labelMax: 60,
  methodsPerSite: 10,
  referenceMax: 80,
  rejectionMax: 300,
  /** Reportes de pago por pedido (evita llenar la base con envios repetidos). */
  reportsPerOrder: 10,
} as const;

const KEY = /^[a-z][a-zA-Z0-9]{0,29}$/;
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,}$/i;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Problemas de la definicion de campos de un tipo (lo que guarda el admin). Vacio = valido. */
export function paymentFieldSpecsProblems(input: unknown): string[] {
  if (!Array.isArray(input) || input.length === 0) return ['Los campos deben ser una lista con al menos uno'];
  if (input.length > PAYMENT_LIMITS.fieldsPerType) return [`Maximo ${PAYMENT_LIMITS.fieldsPerType} campos`];
  const problems: string[] = [];
  const keys = new Set<string>();
  input.forEach((field: unknown, i) => {
    const at = `campos[${i}]`;
    if (!isPlainObject(field)) return problems.push(`${at}: debe ser un objeto`);
    const allowed = ['key', 'label', 'type', 'max', 'required'];
    for (const key of Object.keys(field)) if (!allowed.includes(key)) problems.push(`${at}.${key}: no existe`);
    if (typeof field.key !== 'string' || !KEY.test(field.key)) problems.push(`${at}.key: letras y numeros, empieza en minuscula`);
    else if (keys.has(field.key)) problems.push(`${at}.key: repetido`);
    else keys.add(field.key);
    const label = field.label;
    if (!isPlainObject(label) || typeof label.es !== 'string' || !label.es.trim() || label.es.length > PAYMENT_LIMITS.labelMax) {
      problems.push(`${at}.label.es: obligatorio (hasta ${PAYMENT_LIMITS.labelMax})`);
    } else if (label.en !== undefined && (typeof label.en !== 'string' || label.en.length > PAYMENT_LIMITS.labelMax)) {
      problems.push(`${at}.label.en: texto de hasta ${PAYMENT_LIMITS.labelMax}`);
    } else if (Object.keys(label).some((k) => k !== 'es' && k !== 'en')) problems.push(`${at}.label: solo es y en`);
    if (!['text', 'email', 'phone'].includes(field.type as string)) problems.push(`${at}.type: text, email o phone`);
    if (!Number.isInteger(field.max) || (field.max as number) < 1 || (field.max as number) > PAYMENT_LIMITS.fieldMax) {
      problems.push(`${at}.max: entero entre 1 y ${PAYMENT_LIMITS.fieldMax}`);
    }
    if (typeof field.required !== 'boolean') problems.push(`${at}.required: true o false`);
    return undefined;
  });
  return problems;
}

/** Problemas de los datos de un metodo frente a los campos de su tipo. Rechaza claves no declaradas. Vacio = valido. */
export function paymentDataProblems(fields: readonly PaymentFieldSpec[], data: unknown): string[] {
  if (!isPlainObject(data)) return ['Los datos deben ser un objeto'];
  const problems: string[] = [];
  for (const key of Object.keys(data)) if (!fields.some((f) => f.key === key)) problems.push(`${key}: campo no existe en este tipo`);
  for (const field of fields) {
    const value = data[field.key];
    if (value === undefined || value === null || value === '') {
      if (field.required) problems.push(`${field.key}: es obligatorio`);
      continue;
    }
    if (typeof value !== 'string') problems.push(`${field.key}: debe ser texto`);
    else if (value.length > field.max) problems.push(`${field.key}: maximo ${field.max} caracteres`);
    else if (CONTROL.test(value)) problems.push(`${field.key}: tiene caracteres invisibles o de control`);
    else if (field.type === 'email' && !EMAIL.test(value)) problems.push(`${field.key}: correo invalido`);
    else if (field.type === 'phone' && !PHONE.test(value)) problems.push(`${field.key}: telefono invalido`);
  }
  return problems;
}

/**
 * Forma comparable de una referencia de pago: sin espacios, guiones ni puntos y en mayusculas. Asi "0012-345" y
 * "0012 345" son la misma referencia y no se puede reportar dos veces el mismo pago cambiando el formato.
 */
export const referenceKey = (reference: string): string => reference.normalize('NFKC').replace(/[\s.\-_/]/g, '').toUpperCase();
