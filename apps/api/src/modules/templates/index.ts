// Archivo padre del modulo: lo unico que otros modulos pueden importar.
export { TemplatesModule, TemplatesAdminModule } from './templates.module';
export { TemplatesService } from './services/templates.service';
export { templatesSyncCommand } from './commands/templates-sync.command';
export { pagesOf } from './utils/template-mapper';
