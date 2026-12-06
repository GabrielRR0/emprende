import { validatePlanLimits, validatePlanPrices, withinLimit } from '@app/shared';
import { describeCase } from '@test/support/describe-case';
import { limitsOf, SAFE_LIMITS } from '../utils/plan-mapper';

const LIMITES = { sites: 1, pages: 5, items: 20, storageMb: 100, locations: 1, deliveryZones: 1, customDomain: false, hideBadge: false };

describe('Limites de los planes', () => {
  describeCase('plans', {
    que: 'acepta limites completos, con null como ilimitado',
    espera: 'ningun problema',
    ejecutar: () => validatePlanLimits({ ...LIMITES, items: null }),
    verificar: (problemas) => expect(problemas).toEqual([]),
  });

  describeCase('plans', {
    que: 'rechaza una clave desconocida, un negativo, un decimal, una clave faltante y un flag que no es booleano',
    espera: 'un problema por cada cosa',
    ejecutar: () => {
      const sinPaginas: Record<string, unknown> = { ...LIMITES };
      delete sinPaginas.pages;
      return validatePlanLimits({ ...sinPaginas, items: -1, storageMb: 1.5, hideBadge: 'si', ilimitadoTodo: true }).join(' | ');
    },
    verificar: (texto) => {
      expect(texto).toContain('"ilimitadoTodo" no es un limite conocido');
      expect(texto).toContain('"items" debe ser un entero');
      expect(texto).toContain('"storageMb" debe ser un entero');
      expect(texto).toContain('Falta el limite "pages"');
      expect(texto).toContain('"hideBadge" debe ser true o false');
    },
  });

  describeCase('plans', {
    que: 'precios: todos los periodos, centavos enteros o null',
    espera: 'validos pasan; un periodo inventado y un precio negativo se rechazan',
    ejecutar: () => ({
      validos: validatePlanPrices({ monthly: 500, semiannual: null, yearly: 4800 }),
      malos: validatePlanPrices({ monthly: -5, semiannual: null, yearly: 1, weekly: 1 }).length,
    }),
    verificar: ({ validos, malos }) => {
      expect(validos).toEqual([]);
      expect(malos).toBe(2);
    },
  });

  describeCase('plans', {
    que: 'si los limites guardados estan rotos se usa el valor seguro (lo mas restrictivo), nunca ilimitado',
    espera: 'SAFE_LIMITS: todo en 0 y sin dominio propio',
    ejecutar: () => limitsOf({ code: 'roto', limits: { items: null } }),
    verificar: (limites) => expect(limites).toEqual(SAFE_LIMITS),
  });

  describeCase('plans', {
    que: 'withinLimit: el producto 21 no entra con limite 20; null es ilimitado',
    espera: '20 + 1 > 20 no cabe; 19 + 1 cabe; null siempre cabe',
    ejecutar: () => [withinLimit(20, 20), withinLimit(20, 19), withinLimit(null, 1_000_000)],
    verificar: (r) => expect(r).toEqual([false, true, true]),
  });
});
