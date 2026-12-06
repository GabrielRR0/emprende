import type { LocalizedText, PaymentFieldSpec } from '@app/shared';
import { DbSupport } from '@/support/db';
import type { PaymentTypeResource } from '../contracts/resources';

export const typeFields = (type: Pick<DbSupport.PaymentMethodType, 'fields'>) => type.fields as unknown as PaymentFieldSpec[];

export const toTypeResource = (t: DbSupport.PaymentMethodType): PaymentTypeResource => ({
  code: t.code,
  name: t.name as unknown as LocalizedText,
  fields: typeFields(t),
  active: t.active,
  position: t.position,
});

/** Los datos de un metodo se cifran ligados a SU fila: copiados a otro metodo no descifran. */
export const PAYMENT_DATA_FIELD = 'PaymentMethod.data' as const;
