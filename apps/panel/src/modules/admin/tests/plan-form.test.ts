import { describe, expect, it } from 'vitest';
import { buildPlanChanges, formFromPlan } from '../utils/plan-form';
import type { AdminPlan } from '../services/admin.service';

const plan = {
  code: 'free',
  name: { es: 'Gratis', en: 'Free' },
  limits: { sites: 1, pages: null, items: 20, storageMb: 100, locations: 5, deliveryZones: 5, customDomain: false, hideBadge: false },
  prices: { monthly: null, semiannual: null, yearly: null },
  currency: 'USD',
  rank: 0,
  isDefault: true,
  active: true,
} as AdminPlan;

describe('formulario de un plan', () => {
  it('sin cambios reproduce el plan tal cual (ida y vuelta)', () => {
    const { changes } = buildPlanChanges(formFromPlan(plan), plan);
    expect(changes).toEqual({ name: plan.name, limits: plan.limits, prices: plan.prices, active: true, isDefault: true, rank: 0 });
  });

  it('"sin limite" manda null; los precios se escriben en la moneda del plan y viajan en centavos', () => {
    const form = formFromPlan(plan);
    form.counts.items = { unlimited: true, value: '' };
    form.prices.monthly = '5,50';
    form.prices.yearly = '48';
    const { changes } = buildPlanChanges(form, plan);
    expect(changes?.limits?.items).toBeNull();
    expect(changes?.prices).toEqual({ monthly: 550, semiannual: null, yearly: 4800 });
  });

  it('un tope o un precio que no es numero no se manda y se dice cual falla', () => {
    const form = formFromPlan(plan);
    form.counts.pages = { unlimited: false, value: '-3' };
    form.prices.monthly = 'cinco';
    form.nameEs = '  ';
    expect(buildPlanChanges(form, plan)).toEqual({ changes: null, problems: ['name', 'limit:pages', 'price:monthly'] });
  });

  it('el rango del plan debe ser un entero entre 0 y 1000', () => {
    const form = formFromPlan(plan);
    form.rank = '1001';
    expect(buildPlanChanges(form, plan).problems).toEqual(['rank']);
  });
});
