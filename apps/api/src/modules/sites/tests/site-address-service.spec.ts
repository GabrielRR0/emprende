import { describeCase } from '@test/support/describe-case';
import type { AppConfig } from '@/config';
import type { SettingsService } from '@/modules/settings';
import { toSiteResource, type SiteWithPlan } from '../utils/site-mapper';
import { SiteAddressService } from '../services/public/site-address.service';

const config = { app: { sitesBaseUrl: 'https://mitienda.vercel.app' } } as AppConfig;
const withSetting = (value: string | undefined) => new SiteAddressService({ get: async () => value } as unknown as SettingsService, config);

describe('Modo de direcciones de los sitios', () => {
  describeCase('sites', {
    que: 'sin ajuste guardado (o con un valor invalido) los sitios se abren por ruta',
    espera: 'path en los tres casos: sin valor, basura y vacio',
    ejecutar: async () => [await withSetting(undefined).mode(), await withSetting('basura').mode(), await withSetting('').mode()],
    verificar: (modos) => expect(modos).toEqual(['path', 'path', 'path']),
  });

  describeCase('sites', {
    que: 'el recurso del sitio (la URL que abre el panel) sigue el modo guardado',
    espera: 'https://mitienda.vercel.app/s/yane por ruta y https://yane.mitienda.vercel.app por subdominio',
    ejecutar: async () => {
      const site = { id: 'x', slug: 'yane', name: 'Yane', category: 'servicios', templateId: 't', theme: {}, locales: ['es'], currency: 'CLP', storeTemplateId: null, status: 'PUBLISHED', suspendedAt: null, version: 1, publishedAt: null, plan: { code: 'free', name: {} }, createdAt: new Date(), updatedAt: new Date() } as unknown as SiteWithPlan;
      return [toSiteResource(site, await withSetting('path').urlOf()).url, toSiteResource(site, await withSetting('subdomain').urlOf()).url];
    },
    verificar: (urls) => expect(urls).toEqual(['https://mitienda.vercel.app/s/yane', 'https://yane.mitienda.vercel.app']),
  });
});
