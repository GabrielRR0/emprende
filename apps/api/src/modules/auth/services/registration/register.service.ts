import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { MailSupport } from '@/support/mail';
import { PrismaService } from '@/common/prisma';
import { AuditService } from '@/modules/audit';
import { SecurityService, ThreatModelService, UserVault } from '@/modules/security';
import type { RegisterDto } from '../../contracts/dto/register.dto';
import { normalizeEmail, type RequestContext } from '../../utils/auth-context';
import { PasswordSupport } from '@/support/password';
import { UserAccountService } from '../account/user-account.service';
import { VerificationCodeService } from './verification-code.service';
import { DbSupport } from '@/support/db';

export const REGISTER_RESPONSE = {
  message: 'Si el correo es valido, te enviamos un codigo de verificacion',
};

@Injectable()
export class RegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: VerificationCodeService,
    private readonly mail: MailSupport.Service,
    private readonly security: SecurityService,
    private readonly threats: ThreatModelService,
    private readonly audit: AuditService,
    private readonly accounts: UserAccountService,
    private readonly vault: UserVault,
  ) {}

  /**
   * Crea la cuenta y envia el codigo por correo. Responde siempre lo mismo,
   * exista o no el correo, para no revelar quien esta registrado.
   */
  async register(dto: RegisterDto, context: RequestContext) {
    const email = normalizeEmail(dto.email);
    await this.security.assertNotBlocked({ ip: context.ip, email });

    const existing = await this.accounts.findByEmail(email);
    if (existing) {
      // Cuenta sin verificar: se reenvia el codigo. Cuenta verificada: no se hace nada.
      if (!existing.emailVerifiedAt) await this.sendVerificationCode(existing.id, email).catch(() => undefined);
      return REGISTER_RESPONSE;
    }

    try {
      // Toda cuenta nueva es de emprendedor; ADMIN nunca se crea desde aqui. El 2FA es opcional (ver second-factor/policy).
      const user = await this.prisma.user.create({
        data: {
          ...this.vault.encode({ email, name: dto.name, phone: dto.phone ?? null }),
          passwordHash: await PasswordSupport.hash(dto.password),
          roles: [DbSupport.Role.MERCHANT],
        },
      });

      // Cada cuenta nueva cuenta contra el escudo mass-registration (quien crea muchas desde una IP acaba bloqueado).
      await this.threats.report('mass-registration', { ip: context.ip });
      await this.sendVerificationCode(user.id, email);
      await this.audit.log({
        action: 'auth.register',
        userId: user.id,
        resource: 'User',
        resourceId: user.id,
        ip: context.ip,
        userAgent: context.userAgent,
      });
    } catch (error) {
      // Dos registros simultaneos con el mismo correo: se trata igual que "ya existe".
      if (!(error instanceof DbSupport.Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
    }
    return REGISTER_RESPONSE;
  }

  /**
   * Reenvia el codigo de verificacion. Respuesta generica: si la cuenta esta en la espera entre codigos no se
   * manda otro, pero se responde igual que a un correo inexistente (un 429 delataria que la cuenta existe).
   * Cualquier otro fallo (correo caido, base) se propaga.
   */
  async resendVerification(rawEmail: string) {
    const email = normalizeEmail(rawEmail);
    const user = await this.accounts.findByEmail(email);
    if (user && !user.emailVerifiedAt) {
      try {
        await this.sendVerificationCode(user.id, email);
      } catch (error) {
        if (!(error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS)) throw error;
      }
    }
    return REGISTER_RESPONSE;
  }

  private async sendVerificationCode(userId: string, email: string) {
    const code = await this.codes.issue(userId, 'EMAIL_VERIFICATION');
    await this.mail.send(email, { name: 'verify-email', code, minutes: this.codes.ttlMinutes });
  }
}
