import { paymentDataProblems, paymentFieldSpecsProblems, type PaymentFieldSpec } from '@app/shared';
import { describeCase } from '@test/support/describe-case';

const FIELDS: PaymentFieldSpec[] = [
  { key: 'bank', label: { es: 'Banco' }, type: 'text', max: 10, required: true },
  { key: 'email', label: { es: 'Correo' }, type: 'email', max: 60, required: false },
];

describe('Campos de un metodo de cobro', () => {
  describeCase('payment-methods', {
    que: 'los datos validos pasan; falta un obligatorio, un largo excedido, un campo no declarado y un correo malo se rechazan',
    espera: 'ningun problema en el primero y uno por cada error',
    ejecutar: () => [
      paymentDataProblems(FIELDS, { bank: 'Estado', email: 'a@b.cl' }).length,
      paymentDataProblems(FIELDS, {}).length,
      paymentDataProblems(FIELDS, { bank: 'x'.repeat(11) }).length,
      paymentDataProblems(FIELDS, { bank: 'Estado', extra: 'x' }).length,
      paymentDataProblems(FIELDS, { bank: 'Estado', email: 'no-es-correo' }).length,
      paymentDataProblems(FIELDS, { bank: 'Es\u200Btado' }).length,
    ],
    verificar: (n) => expect(n).toEqual([0, 1, 1, 1, 1, 1]),
  });

  describeCase('payment-methods', {
    que: 'la definicion de campos del admin exige claves unicas, tipo valido y topes',
    espera: 'vacia o con problemas segun el caso',
    ejecutar: () => [
      paymentFieldSpecsProblems(FIELDS).length,
      paymentFieldSpecsProblems([]).length > 0,
      paymentFieldSpecsProblems([FIELDS[0], FIELDS[0]]).length > 0,
      paymentFieldSpecsProblems([{ ...FIELDS[0], type: 'html' }]).length > 0,
      paymentFieldSpecsProblems([{ ...FIELDS[0], max: 99999 }]).length > 0,
    ],
    verificar: (r) => expect(r).toEqual([0, true, true, true, true]),
  });
});
