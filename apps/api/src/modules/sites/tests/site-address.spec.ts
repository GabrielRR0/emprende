import { slugProblem } from '@app/shared';
import { describeCase } from '@test/support/describe-case';
import { siteUrl, slugFromHost } from '../utils/site-address';

const PROD = 'https://mitienda.com';

describe('Direccion de los sitios', () => {
  describeCase('sites', {
    que: 'reconoce el slug de un subdominio directo, con puerto, mayusculas o punto final',
    espera: 'yane en los cuatro casos',
    ejecutar: () => ['yane.mitienda.com', 'YANE.mitienda.com', 'yane.mitienda.com:443', 'yane.mitienda.com.'].map((h) => slugFromHost(PROD, h)),
    verificar: (slugs) => expect(slugs).toEqual(['yane', 'yane', 'yane', 'yane']),
  });

  describeCase('sites', {
    que: 'no acepta otros dominios, dos niveles, el dominio raiz ni un dominio que solo termina parecido',
    espera: 'null en todos',
    ejecutar: () => ['yane.otro.com', 'a.b.mitienda.com', 'mitienda.com', 'yane.falsamitienda.com', 'yanemitienda.com'].map((h) => slugFromHost(PROD, h)),
    verificar: (slugs) => expect(slugs).toEqual([null, null, null, null, null]),
  });

  describeCase('sites', {
    que: 'la direccion publica usa el protocolo y puerto de SITES_BASE_URL',
    espera: 'https en produccion y http con puerto en desarrollo',
    ejecutar: () => [siteUrl(PROD, 'yane'), siteUrl('http://localhost:4321', 'yane')],
    verificar: (urls) => expect(urls).toEqual(['https://yane.mitienda.com', 'http://yane.localhost:4321']),
  });

  describeCase('sites', {
    que: 'slug: rechaza reservados, formato invalido y largos fuera de rango',
    espera: 'problema para admin, www, app, Mi_Tienda, -yane, ab y doble guion; null para yane-creativa',
    ejecutar: () => ['admin', 'www', 'app', 'Mi_Tienda', '-yane', 'ab', 'xn--yane', 'yane-creativa'].map((s) => slugProblem(s) !== null),
    verificar: (malos) => expect(malos).toEqual([true, true, true, true, true, true, true, false]),
  });
});
