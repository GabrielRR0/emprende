# site-content
Contenido de cada sitio según su plantilla: `/api/sites/:siteId/content`.

- **Secciones:** el contenido se valida campo por campo contra el manifiesto (`sectionContentProblems` de `@app/shared`): solo campos declarados, enlaces `https:`/`mailto:`/`tel:`, imágenes subidas a la plataforma, sin caracteres invisibles, inglés solo si el sitio lo tiene. Se valida con el sitio bloqueado.
- **Páginas:** las obligatorias de la categoría siempre están; las opcionales se encienden o apagan. Encender pasa por `PlanLimitsService.assertCanAdd(..., 'pages', ...)` contando el mismo conjunto que se escribe (páginas activas de la plantilla actual).
- Cada cambio sube la versión del sitio y borra su cache pública. La auditoría guarda qué sección cambió, nunca el texto.

Rutas: `GET /` · `PUT /pages/:pageKey/sections/:sectionKey` · `PATCH /pages/:pageKey` (solo el dueño, `@MerchantGroup()`).
