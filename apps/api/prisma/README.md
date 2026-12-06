# prisma
- `schema/<tema>.prisma`: el modelo de datos, un archivo por tema (`base.prisma` = generador y conexión).
- `migrations-src/<tema>/<AAAAMMDDHHMMSS>_<nombre>/`: migraciones versionadas, solo hacia adelante.
- `migrations/`: carpeta plana que arma `scripts/db.ts` en orden de fecha-hora (no se edita ni se versiona).
- `seed.ts`: cuentas demo, solo base local.

Temas: `auth`, `security`, `settings`, `plans` (incluye los planes iniciales: deben existir también en producción), `templates`, `sites` (sitios, páginas y secciones).

Comandos: `pnpm db:create <tema> <nombre>` | `db:migrate` | `db:deploy` | `db:status` | `db:reset` | `db:seed`
(ver docs/CONVENCIONES.md, sección 8).
