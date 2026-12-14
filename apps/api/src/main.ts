import './bootstrap/load-env'; // primero: las rutas leen el entorno al importarse
import { startupReport } from './bootstrap/startup-report';

// Todo fallo (al arrancar o fuera de una peticion) queda escrito con su causa, una pista y el contexto, sin valores secretos.
// Se registra ANTES de cargar la app: cargarla valida el entorno y puede lanzar; sin esto ese error se perdia en el arranque.
process.on('unhandledRejection', (reason) => console.error(startupReport('promesa sin atender', reason)));
process.on('uncaughtException', (error) => console.error(startupReport('excepcion sin atender', error)));

async function bootstrap() {
  // Los modulos se cargan aqui adentro (no arriba) para que un paquete que falta o un entorno invalido caiga en el catch de abajo.
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('./app.module');
  const { configureApp } = await import('./bootstrap/configure-app');
  const { AppConfig } = await import('./config');

  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const config = app.get(AppConfig);
  await app.listen(config.app.port, '0.0.0.0');
  console.log(`API lista en http://localhost:${config.app.port}/api/health`);
}

bootstrap().catch((error: unknown) => {
  console.error(startupReport('no se pudo arrancar', error));
  process.exitCode = 1;
});
