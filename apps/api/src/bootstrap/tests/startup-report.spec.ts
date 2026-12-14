import { describeCase } from '@test/support/describe-case';
import { hintFor, redact, startupReport } from '../startup-report';

describe('startup-report', () => {
  describeCase('startup-report', {
    que: 'un error que trae una direccion de base de datos con clave',
    espera: 'el informe no muestra ni el usuario ni la clave',
    ejecutar: () => startupReport('arranque', new Error("Can't reach database at postgresql://postgres.abc:SuperClave123@host:5432/db"), {}),
    verificar: (texto) => {
      expect(texto).not.toContain('SuperClave123');
      expect(texto).not.toContain('postgres.abc');
      expect(texto).toContain('postgresql://***@host:5432/db');
    },
    describirObtenido: (texto) => texto.split('\n')[2] ?? '',
  });

  describeCase('startup-report', {
    que: 'un paquete que falta en el empaquetado',
    espera: 'dice que no es un problema de variables y nombra el paquete',
    ejecutar: () => startupReport('arranque', new Error("Cannot find module '@nestjs/common'"), { VERCEL: '1' }),
    verificar: (texto) => {
      expect(texto).toContain("Cannot find module '@nestjs/common'");
      expect(texto).toContain('NO es un problema de tus variables');
      expect(texto).toContain('VERCEL=1');
    },
    describirObtenido: (texto) => texto.split('\n').find((l) => l.startsWith('Que hacer')) ?? '',
  });

  describeCase('startup-report', {
    que: 'el contexto del informe',
    espera: 'menciona el entorno pero nunca el valor de una variable secreta',
    ejecutar: () => startupReport('arranque', new Error('x'), { NODE_ENV: 'production', JWT_ACCESS_SECRET: 'no-debe-salir-0123456789' }),
    verificar: (texto) => {
      expect(texto).toContain('NODE_ENV=production');
      expect(texto).not.toContain('no-debe-salir');
    },
    describirObtenido: (texto) => texto.split('\n').find((l) => l.startsWith('Contexto')) ?? '',
  });

  describeCase('startup-report', {
    que: 'distintos fallos conocidos',
    espera: 'cada uno recibe su pista propia y los desconocidos una generica',
    ejecutar: () => ({
      env: hintFor('Variables de entorno invalidas o faltantes:\n  - JWT_ACCESS_SECRET: Required'),
      guard: hintFor('Configuracion insegura para produccion:\n  - algo'),
      db: hintFor("P1001: Can't reach database server"),
      prisma: hintFor('Query engine library for current platform rhel-openssl-3.0.x'),
      otro: hintFor('algo raro'),
    }),
    verificar: (pistas) => {
      expect(pistas.env).toContain('Environment Variables');
      expect(pistas.guard).toContain('localhost');
      expect(pistas.db).toContain('DATABASE_URL');
      expect(pistas.prisma).toContain('binaryTargets');
      expect(pistas.otro).toContain('registros');
    },
    describirObtenido: (pistas) => Object.keys(pistas).join(', '),
  });

  it('redact deja intacto el texto sin direcciones', () => {
    expect(redact('sin direcciones https://example.com/ruta')).toBe('sin direcciones https://example.com/ruta');
  });
});
