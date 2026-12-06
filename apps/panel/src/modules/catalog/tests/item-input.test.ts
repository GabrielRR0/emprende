import { describe, expect, it } from 'vitest';
import { buildItemInput, emptyForm, type ItemForm } from '../utils/item-input';

const form = (extra: Partial<ItemForm> = {}): ItemForm => ({ ...emptyForm(), name: { es: ' Ramo ' }, price: '24.990', ...extra });

describe('buildItemInput', () => {
  it('arma el pedido al API: precio en unidad menor, textos limpios, vacios como null', () => {
    const { input } = buildItemInput(form({ featured: true, categoryId: 'c1', images: ['m1'] }), 'CLP');
    expect(input).toEqual({ kind: 'PRODUCT', name: { es: 'Ramo' }, description: null, price: 24990, compareAtPrice: null, stock: null, featured: true, categoryId: 'c1', images: ['m1'] });
  });

  it('los precios respetan la moneda del sitio (USD usa centavos, VES tambien)', () => {
    expect(buildItemInput(form({ price: '12,5' }), 'USD').input?.price).toBe(1250);
    expect(buildItemInput(form({ price: '1.234,50' }), 'VES').input?.price).toBe(123450);
    expect(buildItemInput(form({ price: '12,5' }), 'CLP').problems).toEqual(['price']);
  });

  it('sin nombre o con un precio que no es numero no se manda nada y se dice que campo falla', () => {
    expect(buildItemInput(form({ name: { es: '  ' }, price: 'siete mil' }), 'CLP')).toEqual({ input: null, problems: ['name', 'price'] });
  });

  it('un producto sin precio solo se acepta si marco "a consultar"', () => {
    expect(buildItemInput(form({ price: '' }), 'CLP').problems).toEqual(['price']);
    expect(buildItemInput(form({ price: '', consult: true }), 'CLP').input?.price).toBeNull();
  });

  it('el ingles vacio no viaja, el ingles escrito si; la descripcion vacia es null', () => {
    const { input } = buildItemInput(form({ name: { es: 'Ramo', en: '  ' }, description: { es: 'Rosas', en: 'Roses' } }), 'CLP');
    expect(input?.name).toEqual({ es: 'Ramo' });
    expect(input?.description).toEqual({ es: 'Rosas', en: 'Roses' });
  });

  it('el stock vacio es "sin control"; un stock invalido se rechaza; en un servicio no aplica', () => {
    expect(buildItemInput(form({ stock: '' }), 'CLP').input?.stock).toBeNull();
    expect(buildItemInput(form({ stock: '12' }), 'CLP').input?.stock).toBe(12);
    expect(buildItemInput(form({ stock: '-1' }), 'CLP').problems).toEqual(['stock']);
    expect(buildItemInput(form({ stock: 'abc', kind: 'SERVICE' }), 'CLP').input?.stock).toBeNull();
  });

  it('el precio anterior, si se escribe, debe ser un monto valido', () => {
    expect(buildItemInput(form({ compareAtPrice: '29.990' }), 'CLP').input?.compareAtPrice).toBe(29990);
    expect(buildItemInput(form({ compareAtPrice: 'x' }), 'CLP').problems).toEqual(['compareAtPrice']);
  });
});
