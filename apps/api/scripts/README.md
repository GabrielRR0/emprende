# scripts
- `db.ts`: comando único de base de datos con protecciones (equivale a php artisan migrate); arma las migraciones por tema.
- `templates-sync.ts`: `pnpm templates:sync`, carga el catálogo de plantillas desde `packages/templates/*/*/manifest.ts` (llama a `templatesSyncCommand` del módulo templates).
- `run-tests.js`: ejecuta pruebas por módulo con reporte en español (`pnpm test:module <modulo>`).
