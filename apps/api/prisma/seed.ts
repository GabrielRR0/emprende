/**
 * Datos de ejemplo para desarrollo:  pnpm db:seed   (Docker lo corre solo al arrancar la API)
 *
 * Crea (si no existen) las cuentas demo. Es DETERMINISTA e idempotente: correrlo dos veces no duplica nada.
 * Los sitios, planes y productos demo se suman aqui cuando existan sus modulos (fases 1 a 3 del plan).
 * SE NIEGA a correr en produccion o contra una base remota (Supabase).
 *
 * Cuentas (clave de todas: Demo12345):
 *   admin@demo.local     ADMIN      (para entrar al admin activa primero el 2FA: /api/auth/2fa/setup)
 *   tienda@demo.local    MERCHANT   (emprendedor con tienda)
 *   servicios@demo.local MERCHANT   (emprendedor que promociona servicios)
 */
import { existsSync } from 'node:fs';
import { PasswordSupport } from '../src/support/password';
import { blockReason } from '../src/database/migration-guard';
import type { AppConfig } from '../src/config';
import { BlindIndexService } from '../src/modules/security/encryption/services/blind-index.service';
import { FieldCipher } from '../src/modules/security/encryption/services/field-cipher.service';
import { KeyRingService } from '../src/modules/security/encryption/services/key-ring.service';
import { UserVault } from '../src/modules/security/encryption/vaults/user.vault';
import { DbSupport } from '../src/support/db';

// Toma apps/api/.env si existe; sin variables, apunta a la base local de Docker (la misma que usa `pnpm db:*`).
if (existsSync('.env')) process.loadEnvFile('.env');
process.env.DATABASE_URL ??= 'postgresql://emprende:emprende@localhost:5434/emprende';
process.env.DIRECT_URL ??= process.env.DATABASE_URL;

// Mismas claves que el API en desarrollo (docker-compose.yml): los datos personales se guardan cifrados.
const keyRing = new KeyRingService({
  security: {
    encryption: {
      keys: process.env.ENCRYPTION_KEYS || `v1:${process.env.ENCRYPTION_KEY ?? 'dev-encryption-key-change-me-0123456789abcdef'}`,
      activeVersion: process.env.ENCRYPTION_ACTIVE_VERSION ?? '',
    },
  },
} as AppConfig);
const vault = new UserVault(new FieldCipher(keyRing), new BlindIndexService(keyRing));

const PASSWORD = 'Demo12345';
const prisma = new DbSupport.PrismaClient();

const motivo = blockReason({ command: 'reset', databaseUrl: process.env.DATABASE_URL ?? '', nodeEnv: process.env.NODE_ENV });
if (motivo) {
  console.error(`[seed BLOQUEADO] El seed solo corre en la base local de desarrollo. ${motivo}`);
  process.exit(1);
}

async function user(email: string, name: string, roles: DbSupport.Role[], phone?: string) {
  return prisma.user.upsert({
    where: { emailHash: vault.emailHash(email) },
    update: {},
    create: {
      ...vault.encode({ email, name, phone }),
      roles,
      passwordHash: await PasswordSupport.hash(PASSWORD),
      emailVerifiedAt: new Date(),
    },
  });
}

async function main() {
  await user('admin@demo.local', 'Admin Demo', [DbSupport.Role.ADMIN]);
  await user('tienda@demo.local', 'Yane Creativa', [DbSupport.Role.MERCHANT], '+584141112233');
  await user('servicios@demo.local', 'Marketing Demo', [DbSupport.Role.MERCHANT], '+584142223344');
  console.log(`Seed listo. Cuentas (clave ${PASSWORD}): admin@demo.local, tienda@demo.local, servicios@demo.local`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
