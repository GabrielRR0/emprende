import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap/configure-app';
import { MailSupport } from '../../src/support/mail';
import { TurnstileSupport } from '../../src/support/turnstile';
import { TotpSupport } from '../../src/support/totp';
import { PrismaService } from '../../src/common/prisma';
import { ResourceContractInterceptor } from './resource-contract';

export const WEB_HEADERS = { 'x-app-client': 'web', 'x-app-key': 'test-web-key' } as const;
export const MOBILE_HEADERS = { 'x-app-client': 'mobile', 'x-app-key': 'test-mobile-key' } as const;
export const SITES_HEADERS = { 'x-app-client': 'sites', 'x-app-key': 'test-sites-key' } as const;

/** Correo falso: guarda lo enviado para que el test lea los codigos. */
export class FakeMail {
  sent: Array<{ to: string; template: { name: string; code?: string; link?: string } }> = [];

  send = async (to: string, template: { name: string; code?: string; link?: string }) => {
    this.sent.push({ to, template });
  };

  /** Si es true, `sendOrThrow` falla como lo haria un servidor de correo con una clave mala. */
  failNext = false;

  sendOrThrow = async (to: string, template: { name: string; code?: string; link?: string }) => {
    if (this.failNext) throw new Error('Invalid login: 535 Authentication failed');
    this.sent.push({ to, template });
  };

  /** Token del enlace de la ultima invitacion de agencia enviada a ese correo. */
  lastInvitationToken(to: string): string {
    const found = [...this.sent].reverse().find((m) => m.to === to && m.template.name === 'agency-invitation');
    const token = found?.template.link?.split('token=')[1];
    if (!token) throw new Error(`No hay invitacion enviada a ${to}`);
    return token;
  }

  lastCode(to: string, name?: string): string {
    const found = [...this.sent].reverse().find((m) => m.to === to && (!name || m.template.name === name));
    if (!found?.template.code) throw new Error(`No hay codigo enviado a ${to}`);
    return found.template.code;
  }
}

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  mail: FakeMail;
  /** Peticion con las cabeceras de la app web ya puestas. */
  web: (method: 'get' | 'post' | 'put' | 'delete' | 'patch') => (url: string) => request.Test;
  /** Peticion como el servidor de los sitios publicos (apps/sites). */
  sites: (method: 'get' | 'post') => (url: string) => request.Test;
  close: () => Promise<void>;
}

/** Verificador falso de Turnstile para las pruebas (no se llama a Cloudflare). */
export interface FakeTurnstile {
  verify: (token: string, ip?: string) => Promise<TurnstileSupport.Result>;
}

export async function createTestApp(options: { turnstile?: FakeTurnstile } = {}): Promise<TestApp> {
  const mail = new FakeMail();
  let builder = Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailSupport.Service).useValue(mail);
  if (options.turnstile) builder = builder.overrideProvider(TurnstileSupport.Service).useValue(options.turnstile);
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  // Comprueba que cada respuesta cumple el Resource que declara su ruta (ver resource-contract.ts).
  app.useGlobalInterceptors(new ResourceContractInterceptor());
  await app.init();

  const prisma = app.get(PrismaService);
  await resetDatabase(prisma);

  const server = app.getHttpServer();
  return {
    app,
    prisma,
    mail,
    web: (method) => (url) => request(server)[method](url).set(WEB_HEADERS),
    sites: (method) => (url) => request(server)[method](url).set(SITES_HEADERS),
    close: () => app.close(),
  };
}

/**
 * Vacia todas las tablas (la base de pruebas es solo para tests). La lista sale de la base misma,
 * asi un modulo nuevo no tiene que acordarse de sumarse aqui; solo se conserva _prisma_migrations.
 */
export async function resetDatabase(prisma: PrismaService) {
  const tablas = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (tablas.length === 0) return;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tablas.map((t) => `"${t.tablename}"`).join(',')} CASCADE`);
  await restoreSeedData(prisma);
}

/**
 * Datos que las migraciones insertan (planes y tipos de metodo de cobro): el TRUNCATE los borra y aqui se vuelven a poner con el
 * MISMO SQL de la migracion, para que los tests vean lo mismo que produccion y no haya dos copias que se desalineen.
 */
const SEEDS = [
  { file: 'plans/20261205130000_crear_planes', insert: 'INSERT INTO "Plan"' },
  { file: 'payments/20261210100500_crear_cobros_y_pagos', insert: 'INSERT INTO "PaymentMethodType"' },
];

async function restoreSeedData(prisma: PrismaService) {
  for (const seed of SEEDS) {
    const sql = readFileSync(join(__dirname, '../../prisma/migrations-src', seed.file, 'migration.sql'), 'utf8');
    const start = sql.indexOf(seed.insert);
    if (start < 0) throw new Error(`No se encontro ${seed.insert} en ${seed.file}`);
    await prisma.$executeRawUnsafe(sql.slice(start, sql.indexOf(';', start) + 1));
  }
}

/** Codigo TOTP valido. `offsetSeconds` permite generar el del paso siguiente (anti-replay). */
export const totp = TotpSupport.generate;

export const PASSWORD = 'Clave12345';
