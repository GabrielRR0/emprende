import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PAYMENT_LIMITS, paymentFieldSpecsProblems, type LocalizedText } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { DbSupport } from '@/support/db';
import type { CreatePaymentTypeDto, UpdatePaymentTypeDto } from '../contracts/dto/payment-method.dto';
import type { PaymentTypeListResource, PaymentTypeResource } from '../contracts/resources';
import { toTypeResource } from '../utils/payment-mapper';

const nameProblems = (name: unknown): string[] => {
  const n = name as Partial<LocalizedText> | null;
  if (!n || typeof n.es !== 'string' || !n.es.trim() || n.es.length > PAYMENT_LIMITS.labelMax) return [`name.es: obligatorio (hasta ${PAYMENT_LIMITS.labelMax})`];
  if (n.en !== undefined && (typeof n.en !== 'string' || n.en.length > PAYMENT_LIMITS.labelMax)) return [`name.en: texto de hasta ${PAYMENT_LIMITS.labelMax}`];
  if (Object.keys(n).some((k) => k !== 'es' && k !== 'en')) return ['name: solo es y en'];
  return [];
};

/**
 * Catalogo de tipos de metodo de cobro (solo admin). Cada cambio se audita DENTRO de la transaccion (logStrict): cambia
 * lo que piden los formularios de todos los sitios, y la auditoria es su unico rastro.
 * Cambiar los campos de un tipo no reescribe los metodos ya guardados: se muestran los campos que siguen declarados y
 * el emprendedor completa los nuevos al editar.
 */
@Injectable()
export class PaymentTypesAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<PaymentTypeListResource> {
    const rows = await this.prisma.paymentMethodType.findMany({ orderBy: [{ position: 'asc' }, { code: 'asc' }] });
    return { items: rows.map(toTypeResource) };
  }

  async create(dto: CreatePaymentTypeDto, admin: AuthUserContext, ctx: RequestContext): Promise<PaymentTypeResource> {
    this.assertValid(dto.name, dto.fields);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.paymentMethodType.create({
          data: { code: dto.code, name: { ...dto.name }, fields: dto.fields as unknown as DbSupport.Prisma.InputJsonValue, active: dto.active ?? true, position: dto.position ?? 0 },
        });
        await this.audit.logStrict({ action: 'payment_types.created', userId: admin.id, resource: 'PaymentMethodType', resourceId: dto.code, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { after: toTypeResource(created) } }, tx);
        return created;
      });
      return toTypeResource(row);
    } catch (error) {
      if (error instanceof DbSupport.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException({ message: 'Ya existe ese tipo', code: 'PAYMENT_TYPE_EXISTS' });
      throw error;
    }
  }

  async update(code: string, dto: UpdatePaymentTypeDto, admin: AuthUserContext, ctx: RequestContext): Promise<PaymentTypeResource> {
    if (dto.name !== undefined || dto.fields !== undefined) this.assertValid(dto.name, dto.fields, true);
    const row = await this.prisma.$transaction(async (tx) => {
      const before = await tx.paymentMethodType.findUnique({ where: { code } });
      if (!before) throw new NotFoundException('Tipo no encontrado');
      const after = await tx.paymentMethodType.update({
        where: { code },
        data: { name: dto.name ? { ...dto.name } : undefined, fields: dto.fields as unknown as DbSupport.Prisma.InputJsonValue | undefined, active: dto.active, position: dto.position },
      });
      await this.audit.logStrict(
        { action: 'payment_types.updated', userId: admin.id, resource: 'PaymentMethodType', resourceId: code, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { before: toTypeResource(before), after: toTypeResource(after) } },
        tx,
      );
      return after;
    });
    return toTypeResource(row);
  }

  private assertValid(name: unknown, fields: unknown, partial = false) {
    const problems = [...(partial && name === undefined ? [] : nameProblems(name)), ...(partial && fields === undefined ? [] : paymentFieldSpecsProblems(fields))];
    if (problems.length > 0) throw new BadRequestException({ message: 'Revisa el tipo de metodo', problems });
  }
}
