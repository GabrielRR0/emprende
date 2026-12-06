# templates
Catálogo de plantillas. La fuente de verdad son los manifiestos de `packages/templates/<categoria>/<id>/manifest.ts` (fase 2); `pnpm templates:sync` los carga en la tabla `Template`.

- **Sync todo o nada:** valida todos los manifiestos (`manifestProblems` de `@app/shared`: forma, campos y el contrato de su categoría) y que su `minPlan` exista. Si uno falla no se escribe ninguno. Una lista vacía se rechaza (retiraría todo).
- **Automático contra manual:** el sync solo escribe lo que viene del manifiesto. `active` y `featured` son del admin y nunca se pisan.
- **Retiro sin borrar:** una plantilla que ya no está en el repositorio queda `available = false`; los sitios que la usan siguen funcionando, pero no se ofrece a nuevos. Si vuelve, se ofrece otra vez.
- **Hash:** si el manifiesto no cambió (`manifestHash`, JSON con claves ordenadas), no se escribe.
- **Plan mínimo:** por defecto todas son gratis; `minPlan` marca las de pago. `usable()` decide si un sitio puede elegirla (categoría, que se ofrezca y rango del plan). Un plan mínimo que ya no existe la deja cerrada.
- La auditoría de cada sync va dentro de la transacción (`logStrict`).

Rutas: `GET /api/templates[?category=]` y `GET /api/templates/:id` (públicas) · `GET /api/<admin>/templates` · `PATCH /api/<admin>/templates/:id` (`@Audit`).
