import { describeCase } from '@test/support/describe-case';
import { OrderLineError, priceLines, stockMoves, type PricedItem } from '../utils/order-lines';

const item = (over: Partial<PricedItem> & { id: string }): PricedItem => ({ name: { es: 'Torta', en: 'Cake' }, price: 1000, stock: null, variants: [], ...over });
const code = (fn: () => unknown) => {
  try {
    fn();
    return 'sin error';
  } catch (e) {
    return e instanceof OrderLineError ? e.code : String(e);
  }
};

describe('Precio de las lineas de un pedido', () => {
  describeCase('orders', {
    que: 'el precio sale del producto de la base, no de lo que mande el navegador',
    espera: 'subtotal 2 x 1000 + 1 x 500 = 2500, con el nombre en el idioma del comprador',
    ejecutar: () => priceLines([{ itemId: 'a', quantity: 2 }, { itemId: 'b', quantity: 1 }], [item({ id: 'a' }), item({ id: 'b', price: 500, name: { es: 'Pan' } })], 'en'),
    verificar: (r) => {
      expect(r.subtotal).toBe(2500);
      expect(r.lines.map((l) => l.name)).toEqual(['Cake', 'Pan']);
    },
  });

  describeCase('orders', {
    que: 'una variante con precio propio manda; sin precio usa el del producto',
    espera: '3 x 700 = 2100 y 1 x 1000 = 1000',
    ejecutar: () =>
      priceLines(
        [{ itemId: 'a', variantId: 'v1', quantity: 3 }, { itemId: 'a', variantId: 'v2', quantity: 1 }],
        [item({ id: 'a', variants: [{ id: 'v1', name: { es: 'S' }, price: 700, stock: null }, { id: 'v2', name: { es: 'L' }, price: null, stock: null }] })],
        'es',
      ).lines.map((l) => l.lineTotal),
    verificar: (totals) => expect(totals).toEqual([2100, 1000]),
  });

  describeCase('orders', {
    que: 'rechaza lineas invalidas: producto ajeno, variante faltante o ajena, sin precio, repetida',
    espera: 'un codigo estable para cada caso',
    ejecutar: () => {
      const con = item({ id: 'a', variants: [{ id: 'v1', name: { es: 'S' }, price: null, stock: null }] });
      return [
        code(() => priceLines([{ itemId: 'x', quantity: 1 }], [item({ id: 'a' })], 'es')),
        code(() => priceLines([{ itemId: 'a', quantity: 1 }], [con], 'es')),
        code(() => priceLines([{ itemId: 'a', variantId: 'otra', quantity: 1 }], [con], 'es')),
        code(() => priceLines([{ itemId: 'a', variantId: 'v1', quantity: 1 }], [item({ id: 'a', price: null, variants: [{ id: 'v1', name: { es: 'S' }, price: null, stock: null }] })], 'es')),
        code(() => priceLines([{ itemId: 'a', quantity: 1 }, { itemId: 'a', quantity: 2 }], [item({ id: 'a' })], 'es')),
        code(() => priceLines([{ itemId: 'a', variantId: 'v1', quantity: 1 }], [item({ id: 'a' })], 'es')),
      ];
    },
    verificar: (codes) => expect(codes).toEqual(['ITEM_NOT_FOUND', 'VARIANT_REQUIRED', 'VARIANT_NOT_FOUND', 'PRICE_ON_REQUEST', 'DUPLICATE_LINE', 'VARIANT_NOT_FOUND']),
  });

  describeCase('orders', {
    que: 'avisa si no alcanza el stock controlado y acepta cuando no se controla (null) o alcanza justo',
    espera: 'OUT_OF_STOCK solo con 2 pedidos y 1 en stock',
    ejecutar: () => [
      code(() => priceLines([{ itemId: 'a', quantity: 2 }], [item({ id: 'a', stock: 1 })], 'es')),
      code(() => priceLines([{ itemId: 'a', quantity: 1 }], [item({ id: 'a', stock: 1 })], 'es')),
      code(() => priceLines([{ itemId: 'a', quantity: 99 }], [item({ id: 'a', stock: null })], 'es')),
    ],
    verificar: (codes) => expect(codes).toEqual(['OUT_OF_STOCK', 'sin error', 'sin error']),
  });

  describeCase('orders', {
    que: 'topes: mas de 30 lineas y un total sobre el maximo',
    espera: 'TOO_MANY_LINES y TOTAL_TOO_HIGH',
    ejecutar: () => {
      const many = Array.from({ length: 31 }, (_, i) => ({ itemId: `i${i}`, quantity: 1 }));
      return [
        code(() => priceLines(many, many.map((m) => item({ id: m.itemId })), 'es')),
        code(() => priceLines([{ itemId: 'a', quantity: 99 }], [item({ id: 'a', price: 900_000_000 })], 'es')),
      ];
    },
    verificar: (codes) => expect(codes).toEqual(['TOO_MANY_LINES', 'TOTAL_TOO_HIGH']),
  });

  describeCase('orders', {
    que: 'stockMoves suma por fila y las ordena por id (dos aceptaciones a la vez bloquean en el mismo orden)',
    espera: 'variantes y productos agrupados y ordenados',
    ejecutar: () =>
      stockMoves([
        { itemId: 'b', variantId: null, quantity: 1 },
        { itemId: 'a', variantId: 'v2', quantity: 2 },
        { itemId: 'a', variantId: 'v1', quantity: 1 },
        { itemId: 'b', variantId: null, quantity: 4 },
      ]),
    verificar: (m) => expect(m).toEqual({ items: [['b', 5]], variants: [['v1', 1], ['v2', 2]] }),
  });
});
