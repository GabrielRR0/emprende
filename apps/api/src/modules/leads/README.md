# leads

Mensajes del formulario de contacto de cada sitio.

## Rutas

Publico: `POST /api/public/leads?host=` (Turnstile obligatorio y limite por IP del visitante).
Dueno: `GET /api/sites/:siteId/leads` y `PATCH /:leadId` (marcar leido).

## Reglas

- El mensaje y el cliente (`customers.touch`) se guardan juntos.
- El sitio sale del host; un `siteId` del navegador no existe.
