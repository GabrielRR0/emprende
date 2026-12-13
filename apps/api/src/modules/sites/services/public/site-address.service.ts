import { Injectable } from '@nestjs/common';
import { DEFAULT_ADDRESS_MODE, isSiteAddressMode, siteAddress, type SiteAddressMode } from '@app/shared';
import { AppConfig } from '@/config';
import { SettingsService } from '@/modules/settings';

/**
 * Como se abre un sitio publico (ajuste del super admin "sites.addressMode"): por ruta o por subdominio. Es el UNICO lugar
 * que lee el ajuste: el panel, el sitio publico y el admin arman la direccion con el mismo modo. Un valor ausente o
 * invalido cae al modo por defecto (por ruta, que funciona sin dominio).
 */
@Injectable()
export class SiteAddressService {
  constructor(
    private readonly settings: SettingsService,
    private readonly config: AppConfig,
  ) {}

  async mode(): Promise<SiteAddressMode> {
    const value = await this.settings.get('sites.addressMode');
    return isSiteAddressMode(value) ? value : DEFAULT_ADDRESS_MODE;
  }

  /** Lee el modo UNA vez y devuelve la funcion que arma la direccion de cada sitio (para listas). */
  async urlOf(): Promise<(slug: string) => string> {
    const mode = await this.mode();
    return (slug) => siteAddress(this.config.app.sitesBaseUrl, slug, mode);
  }
}
