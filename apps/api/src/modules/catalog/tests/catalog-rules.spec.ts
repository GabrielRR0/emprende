import { contactKey, isItemSlug, itemSlugFrom } from '@app/shared';
import { describeCase } from '@test/support/describe-case';
import { visibleSql } from '../utils/catalog-visibility';
import { isAvailable, type ItemWithParts } from '../utils/item-mapper';

describe('Reglas del catalogo', () => {
  describeCase('catalog', {
    que: 'el slug se arma desde el nombre sin tildes ni simbolos y respeta el formato',
    espera: 'torta-de-chocolate y valida el formato',
    ejecutar: () => [itemSlugFrom('¡Torta de Chocolate!'), itemSlugFrom('Café  ñandú'), isItemSlug('torta-1'), isItemSlug('Torta'), isItemSlug('a--b')],
    verificar: (r) => expect(r).toEqual(['torta-de-chocolate', 'cafe-nandu', true, false, false]),
  });

  describeCase('catalog', {
    que: 'hay stock si no se controla, si queda, o si alguna variante tiene; sin stock en todas no hay',
    espera: 'true, true, true, false, false',
    ejecutar: () => {
      const a = (stock: number | null, variants: Array<{ stock: number | null }> = []) => isAvailable({ stock, variants } as unknown as ItemWithParts);
      return [a(null), a(3), a(0, [{ stock: 0 }, { stock: 2 }]), a(5, [{ stock: 0 }]), a(0)];
    },
    verificar: (r) => expect(r).toEqual([true, true, true, false, false]),
  });

  describeCase('catalog', {
    que: 'al bajar de plan, el tope oculta lo que sobra en SQL (tope 0 no muestra nada)',
    espera: 'TRUE sin tope, FALSE con tope 0 y comparacion por (createdAt, id) con tope',
    ejecutar: () => [visibleSql('all').sql, visibleSql('none').sql, visibleSql({ createdAt: new Date(), id: 'x' }).sql],
    verificar: (sql) => {
      expect(sql[0]).toBe('TRUE');
      expect(sql[1]).toBe('FALSE');
      expect(sql[2]).toContain('"createdAt", "id"');
    },
  });

  describeCase('customers', {
    que: 'el cliente se reconoce por los digitos del telefono, o por el correo si no hay telefono',
    espera: 'mismo cliente con distinto formato de telefono; correo en minusculas; null sin contacto',
    ejecutar: () => [contactKey('+56 9 1234 5678', null), contactKey('56912345678', 'x@y.cl'), contactKey('123', ' Ana@Mail.CL '), contactKey(null, null)],
    verificar: (k) => {
      expect(k[0]).toBe(k[1]);
      expect(k[2]).toBe('mail:ana@mail.cl');
      expect(k[3]).toBeNull();
    },
  });
});
