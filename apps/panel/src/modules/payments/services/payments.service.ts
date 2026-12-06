import type { LocalizedText, PaymentFieldSpec } from '@app/shared';
import { api } from '@/lib/api';

/** Espejo de PaymentMethodResource / PaymentTypeResource del API (modules/payment-methods/contracts/resources). */
export interface PaymentType {
  code: string;
  name: LocalizedText;
  fields: PaymentFieldSpec[];
  active: boolean;
}
export interface PaymentMethod {
  id: string;
  typeCode: string;
  typeName: LocalizedText;
  label: string;
  data: Record<string, string>;
  active: boolean;
}
export interface PaymentMethodInput {
  label: string;
  data: Record<string, string>;
  active: boolean;
}

const base = (siteId: string) => `/sites/${encodeURIComponent(siteId)}/payment-methods`;

export const paymentsService = {
  types: (siteId: string) => api<{ items: PaymentType[] }>(`${base(siteId)}/types`).then((r) => r.items),
  list: (siteId: string) => api<{ items: PaymentMethod[] }>(base(siteId)).then((r) => r.items),
  create: (siteId: string, typeCode: string, input: PaymentMethodInput) => api<PaymentMethod>(base(siteId), { method: 'POST', json: { typeCode, ...input } }),
  update: (siteId: string, id: string, input: Partial<PaymentMethodInput>) => api<PaymentMethod>(`${base(siteId)}/${encodeURIComponent(id)}`, { method: 'PATCH', json: input }),
  remove: (siteId: string, id: string) => api<void>(`${base(siteId)}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
