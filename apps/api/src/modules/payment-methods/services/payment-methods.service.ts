import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PAYMENT_LIMITS, paymentDataProblems, type LocalizedText, type StorePaymentMethod } from '@app/shared';
import { PrismaService } from '@/common/prisma';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { AuditService } from '@/modules/audit';
import { PlanLimitsService } from '@/modules/plans';
import { FieldCipher } from '@/modules/security';
import { SitesService } from '@/modules/sites';
import { DbSupport } from '@/support/db';
import type { CreatePaymentMethodDto, UpdatePaymentMethodDto } from '../contracts/dto/payment-method.dto';
import type { PaymentMethodListResource, PaymentMethodResource, PaymentTypeListResource } from '../contracts/resources';
import { PAYMENT_DATA_FIELD, toTypeResource, typeFields } from '../utils/payment-mapper';

type Tx = DbSupport.Prisma.TransactionClient;
type MethodWithType = DbSupport.Prisma.PaymentMethodGetPayload<{ include: { type: true } }>;

/** Solo texto: lo que el emprendedor escribio, sin claves vacias. */
const cleanData = (data: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'string' && v.trim() !== '').map(([k, v]) => [k, (v as string).trim()]));

/**
 * Metodos de cobro de cada sitio (transferencia, pago movil...). Los datos se validan contra los campos del tipo y se
 * guardan CIFRADOS (FieldCipher, ligados a la fila). El comprador los ve solo con su pedido ACEPTADO (forOrder).
 */
@Injectable()
export class PaymentMethodsService {
  private readonly logger = new Logger(PaymentMethodsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sites: SitesService,
    private readonly limits: PlanLimitsService,
    private readonly cipher: FieldCipher,
    private readonly audit: AuditService,
  ) {}

  async types(): Promise<PaymentTypeListResource> {
    const rows = await this.prisma.paymentMethodType.findMany({ where: { active: true }, orderBy: [{ position: 'asc' }, { code: 'asc' }] });
    return { items: rows.map(toTypeResource) };
  }

  async list(user: AuthUserContext, siteId: string, ctx: RequestContext): Promise<PaymentMethodListResource> {
    await this.sites.requireOwned(user, siteId, 'view', ctx);
    const rows = await this.prisma.paymentMethod.findMany({ where: { siteId }, include: { type: true }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: PAYMENT_LIMITS.methodsPerSite * 2 });
    return { items: rows.map((m) => this.toResource(m)) };
  }

  async create(user: AuthUserContext, siteId: string, dto: CreatePaymentMethodDto, ctx: RequestContext): Promise<PaymentMethodResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const method = await this.prisma.$transaction(async (tx) => {
      // Sitio bloqueado: dos altas a la vez no pasan el tope.
      await this.limits.lockSite(tx, siteId);
      if ((await tx.paymentMethod.count({ where: { siteId } })) >= PAYMENT_LIMITS.methodsPerSite) {
        throw new ConflictException({ message: `Maximo ${PAYMENT_LIMITS.methodsPerSite} metodos de cobro`, code: 'PAYMENT_METHOD_LIMIT' });
      }
      const type = await tx.paymentMethodType.findFirst({ where: { code: dto.typeCode, active: true } });
      if (!type) throw new BadRequestException({ message: 'Ese tipo de metodo no existe', code: 'PAYMENT_TYPE_NOT_FOUND' });
      const data = this.validData(type, dto.data);
      const id = randomUUID();
      return tx.paymentMethod.create({
        data: { id, siteId, typeCode: type.code, label: dto.label.trim(), data: this.encrypt(id, data), active: dto.active ?? true, position: dto.position ?? 0 },
        include: { type: true },
      });
    });
    await this.log('payment_methods.created', user, siteId, method.id, ctx);
    return this.toResource(method);
  }

  async update(user: AuthUserContext, siteId: string, methodId: string, dto: UpdatePaymentMethodDto, ctx: RequestContext): Promise<PaymentMethodResource> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const current = await this.prisma.paymentMethod.findFirst({ where: { id: methodId, siteId }, include: { type: true } });
    if (!current) throw new NotFoundException('Metodo de cobro no encontrado');
    const method = await this.prisma.paymentMethod.update({
      where: { id: methodId },
      data: {
        label: dto.label?.trim(),
        data: dto.data ? this.encrypt(methodId, this.validData(current.type, dto.data)) : undefined,
        active: dto.active,
        position: dto.position,
      },
      include: { type: true },
    });
    await this.log('payment_methods.updated', user, siteId, methodId, ctx, { fields: Object.keys(dto) });
    return this.toResource(method);
  }

  /** Los reportes ya hechos conservan el nombre del metodo (methodLabel); su enlace queda vacio. */
  async remove(user: AuthUserContext, siteId: string, methodId: string, ctx: RequestContext): Promise<void> {
    await this.sites.requireOwned(user, siteId, 'edit', ctx);
    const { count } = await this.prisma.paymentMethod.deleteMany({ where: { id: methodId, siteId } });
    if (count === 0) throw new NotFoundException('Metodo de cobro no encontrado');
    await this.log('payment_methods.deleted', user, siteId, methodId, ctx);
  }

  /** Lo que ve el comprador de un pedido ACEPTADO (el modulo de pedidos decide cuando llamar). */
  async forOrder(tx: Tx, siteId: string): Promise<StorePaymentMethod[]> {
    const rows = await tx.paymentMethod.findMany({
      where: { siteId, active: true, type: { active: true } },
      include: { type: true },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      take: PAYMENT_LIMITS.methodsPerSite,
    });
    return rows.flatMap((m) => {
      const data = this.safeDecrypt(m);
      if (!data) return [];
      const fields = typeFields(m.type).filter((f) => data[f.key]).map((f) => ({ key: f.key, label: f.label, value: data[f.key] }));
      return [{ id: m.id, type: m.typeCode, typeName: m.type.name as unknown as LocalizedText, label: m.label, fields }];
    });
  }

  /** Metodo activo del sitio para un reporte de pago (400 si no existe o esta apagado). */
  async forReport(tx: Tx, siteId: string, methodId: string): Promise<{ id: string; typeCode: string; label: string }> {
    const method = await tx.paymentMethod.findFirst({ where: { id: methodId, siteId, active: true, type: { active: true } }, select: { id: true, typeCode: true, label: true } });
    if (!method) throw new BadRequestException({ message: 'Ese metodo de pago no esta disponible', code: 'PAYMENT_METHOD_NOT_FOUND' });
    return method;
  }

  private validData(type: DbSupport.PaymentMethodType, input: Record<string, unknown>): Record<string, string> {
    const data = cleanData(input);
    const problems = paymentDataProblems(typeFields(type), data);
    if (problems.length > 0) throw new BadRequestException({ message: 'Revisa los datos del metodo de cobro', problems });
    return data;
  }

  private encrypt(id: string, data: Record<string, string>): string {
    return this.cipher.encrypt(PAYMENT_DATA_FIELD, JSON.stringify(data), id);
  }

  private safeDecrypt(method: MethodWithType): Record<string, string> | null {
    try {
      return JSON.parse(this.cipher.decrypt(PAYMENT_DATA_FIELD, method.data, method.id)) as Record<string, string>;
    } catch (error) {
      this.logger.error(`No se pudo descifrar el metodo ${method.id}: ${(error as Error).message}`);
      return null;
    }
  }

  private toResource(m: MethodWithType): PaymentMethodResource {
    return {
      id: m.id,
      typeCode: m.typeCode,
      typeName: m.type.name as unknown as LocalizedText,
      label: m.label,
      data: this.safeDecrypt(m) ?? {},
      active: m.active,
      position: m.position,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    };
  }

  private log(action: string, user: AuthUserContext, siteId: string, id: string, ctx: RequestContext, metadata?: Record<string, unknown>) {
    // Nunca los datos de la cuenta: solo que metodo cambio.
    return this.audit.log({ action, userId: user.id, resource: 'PaymentMethod', resourceId: id, ip: ctx.ip, userAgent: ctx.userAgent, metadata: { siteId, ...metadata } });
  }
}
