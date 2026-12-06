import type { LocalizedText, PaymentFieldSpec } from '@app/shared';

export interface PaymentTypeResource {
  code: string;
  name: LocalizedText;
  fields: PaymentFieldSpec[];
  active: boolean;
  position: number;
}

export interface PaymentTypeListResource {
  items: PaymentTypeResource[];
}

/** Un metodo de cobro como lo ve su dueno (con sus datos descifrados). */
export interface PaymentMethodResource {
  id: string;
  typeCode: string;
  typeName: LocalizedText;
  label: string;
  data: Record<string, string>;
  active: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentMethodListResource {
  items: PaymentMethodResource[];
}
