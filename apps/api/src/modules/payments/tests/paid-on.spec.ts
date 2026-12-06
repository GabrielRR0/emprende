import { referenceKey } from '@app/shared';
import { describeCase } from '@test/support/describe-case';
import { parsePaidOn } from '../utils/paid-on';

const NOW = new Date('2026-12-05T15:00:00Z');

describe('Fecha y referencia de un reporte de pago', () => {
  describeCase('payments', {
    que: 'acepta hoy, ayer y hasta un dia adelante (husos horarios); rechaza fechas falsas, muy futuras o de hace mas de un ano',
    espera: 'solo las tres primeras son fecha',
    ejecutar: () => ['2026-12-05', '2026-12-04', '2026-12-06', '2026-12-08', '2026-02-30', '2025-01-01', 'hoy'].map((d) => parsePaidOn(d, NOW) !== null),
    verificar: (ok) => expect(ok).toEqual([true, true, true, false, false, false, false]),
  });

  describeCase('payments', {
    que: 'la referencia se compara sin espacios, guiones ni mayusculas: no se puede reportar el mismo pago cambiando el formato',
    espera: 'las cuatro variantes dan la misma clave',
    ejecutar: () => ['0012-345 678', '0012 345 678', '0012.345.678', '00-12/345_678'].map(referenceKey),
    verificar: (keys) => expect(new Set(keys).size).toBe(1),
  });
});
