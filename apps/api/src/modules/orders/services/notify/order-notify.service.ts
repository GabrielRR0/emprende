import { Injectable, Logger } from '@nestjs/common';
import { formatMoney, type CurrencyCode } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import { UserVault } from '@/modules/security';
import type { LiveSite } from '@/modules/sites';
import { MailSupport } from '@/support/mail';

/**
 * Avisa al emprendedor de cada pedido nuevo. Va DESPUES de guardar el pedido y nunca lo rompe: si el correo falla, el
 * pedido ya esta en su panel (MailSupport.send registra el error y no lanza).
 */
@Injectable()
export class OrderNotifyService {
  private readonly logger = new Logger(OrderNotifyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: UserVault,
    private readonly mail: MailSupport.Service,
  ) {}

  async newOrder(site: LiveSite, order: { number: number; total: number; currency: string }): Promise<void> {
    try {
      const owner = this.vault.decode(await this.prisma.user.findUnique({ where: { id: site.ownerId }, select: { email: true } }));
      if (!owner?.email) return;
      await this.mail.send(owner.email, { name: 'new-order', siteName: site.name, number: order.number, total: formatMoney(order.total, order.currency as CurrencyCode, 'es') });
    } catch (error) {
      this.logger.error(`No se pudo avisar el pedido #${order.number} del sitio ${site.slug}: ${(error as Error).message}`);
    }
  }
}
