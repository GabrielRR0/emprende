# Mapa de la API

Todas las rutas cuelgan de `/api`. Documentación interactiva: **Swagger en `http://localhost:3001/docs`** (solo fuera de producción). GraphQL en `/api/graphql`.

## Cabeceras obligatorias

Toda petición (salvo `GET /api/health`) debe llevar:

| Cabecera | Valor |
|---|---|
| `X-App-Client` | `web`, `mobile` o `sites` |
| `X-App-Key` | la clave de esa app (`APP_CLIENT_KEY_WEB` / `APP_CLIENT_KEY_MOBILE` / `APP_CLIENT_KEY_SITES`) |
| `Authorization` | `Bearer <accessToken>` en rutas con sesión |

Sin ellas responde `403 Cliente no autorizado`. Más sobre el porqué en [SEGURIDAD.md](SEGURIDAD.md).

**Cliente `sites`:** es el servidor de los sitios públicos (`apps/sites`); su clave vive solo en ese servidor. No tiene límite de peticiones por IP (todas las visitas llegan desde sus pocas IPs) y, a cambio, **solo puede usar las rutas marcadas con `@SitesServer()`** (hoy `GET /api/public/sites/resolve`): con esa clave cualquier otra ruta responde `403`.

**Sesión:** el login devuelve `accessToken` (15 min). En la **web** el refresh token va en una cookie `httpOnly` (envía las peticiones con `credentials: 'include'`); en **móvil** viene en el body como `refreshToken`. Cuando el access token vence, llama a `POST /api/auth/refresh`. Si varias pestañas o peticiones refrescan a la vez con el mismo token, solo una gana: las demás reciben `401`. **Dispositivo:** al iniciar sesión desde un dispositivo nuevo el API entrega un secreto de dispositivo: en la **web** una cookie `httpOnly` `device_token` (ruta `/api/auth`, 30 días; no hay que hacer nada más que enviar `credentials: 'include'`) y en **móvil** el campo `deviceToken` del body, que la app debe guardar de forma segura y enviar en la cabecera `x-device-token` en `login` y `refresh`. **Una sesión solo se renueva con el dispositivo con el que se abrió** (si no, `401` y hay que iniciar sesión de nuevo). **El cliente debe reintentar el refresh una vez** (ya con el cookie nuevo que dejó la ganadora) antes de cerrar la sesión del usuario. Las respuestas de login, refresh y verificación de correo traen `enrollment` (si la cuenta debe activar passkey o 2FA y hasta cuándo); con `SECOND_FACTOR_MODE=enforce`, quien debe activarlo y no lo hizo recibe `403 SECOND_FACTOR_ENROLLMENT_REQUIRED` en todo salvo las rutas de enrolamiento. **Guía completa para el frontend: [FRONTEND-SEGURIDAD.md](FRONTEND-SEGURIDAD.md).**

**✋ "No soy un robot" (opcional):** las rutas marcadas ✋ (`register`, `login`, `resend-code` y `password/forgot`) exigen la cabecera `x-turnstile-token` con la respuesta del widget de Cloudflare Turnstile **solo si** el servidor tiene `TURNSTILE_ENABLED=true` (`GET /auth/human-check` lo dice). Cada token sirve una vez. Errores: `403 HUMAN_CHECK_REQUIRED` (falta), `403 HUMAN_CHECK_FAILED` (falso, vencido o repetido) y `503 HUMAN_CHECK_UNAVAILABLE` (Cloudflare no respondió: reintentar).

**Errores comunes:** `400` datos inválidos · `401` sin sesión/token vencido · `403` sin permiso (o `code: TWO_FACTOR_REQUIRED`, `EMAIL_NOT_VERIFIED`) · `404` no existe o no te corresponde · `409` conflicto (duplicado, límite de plan) · `429` demasiadas peticiones.

**Leyenda de acceso:** 🌐 público · 🔓 sin sesión pero sensible (límite 10/min) · 🔑 requiere sesión · 👤 requiere rol (y ser dueño del recurso) · 🛡 administrador con 2FA.

## Auth — `/api/auth`

| Método y ruta | Acceso | Para qué |
|---|---|---|
| `GET /human-check` | 🔓 | ¿Está activo el "no soy un robot"? Responde `{ enabled, siteKey }` (la clave pública del widget, o `null` si está apagado). La web lo consulta antes de dibujar sus formularios |
| `POST /register` | 🔓 | Crea la cuenta de emprendedor (MERCHANT) y envía un código al correo. ✋ |
| `POST /verify-email` | 🔓 | Verifica el correo con el código e inicia sesión |
| `POST /resend-code` | 🔓 | Reenvía el código (1 por minuto). ✋ |
| `POST /login` | 🔓 | Correo + contraseña. Si hay 2FA devuelve `twoFactorRequired`, `challengeToken`, `methods` y `unusual` (true = inicio de sesión raro: solo `totp`/`backup`, sin correo). Si el inicio es muy raro, `methods` puede incluir `"passkey"` (usar `/passkeys/step-up/*`). Si el inicio es muy raro y la cuenta **no tiene 2FA ni passkey**: `403` con `code: "SECOND_FACTOR_REQUIRED"` (activar 2FA desde su dispositivo habitual) |
| `POST /login/2fa` | 🔓 | Segundo paso: TOTP, código de respaldo o código por correo |
| `POST /login/2fa/email-code` | 🔓 | Envía el código del segundo paso por correo |
| `POST /refresh` | 🔓 | Renueva el access token (rota el refresh token) |
| `POST /password/forgot` · `/password/reset` | 🔓 | Recuperar contraseña con código por correo |
| `POST /google` | 🔓 | Entrar o registrarse con Google (`idToken`) |
| `POST /google/link/confirm` | 🔓 | Confirma con código la vinculación de Google a una cuenta existente |
| `POST /logout` · `/logout-all` | 🔑 | Cierra esta sesión o todas |
| `GET /sessions` · `DELETE /sessions/:id` | 🔑 | Ver y cerrar sesiones propias |
| `GET /devices` · `DELETE /devices/:id` | 🔑 | Dispositivos de confianza propios (`current`, `confirmed`, `lastCountry`); quitar uno cierra sus sesiones |
| `POST /passkeys/register/options` · `POST /passkeys/register/verify` | 🔑 | Agregar una passkey (huella, Face ID, Windows Hello). Pide la contraseña y, con `RISK_MODE=enforce`, un dispositivo confirmado (`403 TRUSTED_DEVICE_REQUIRED`) |
| `GET /passkeys` · `PATCH /passkeys/:id` · `DELETE /passkeys/:id` | 🔑 | Mis passkeys (nombre, si se sincroniza, último uso). Una ajena responde `404` |
| `POST /passkeys/login/options` · `POST /passkeys/login/verify` | 🔓 | **Entrar con passkey**, sin correo ni contraseña. Entrega la sesión igual que `/login` (cookie en web, body en móvil) |
| `POST /passkeys/step-up/options` · `POST /passkeys/step-up/verify` | 🔓 | Segundo paso con passkey cuando `/login` devolvió `methods` con `"passkey"` (se envía el `challengeToken`) |
| `GET /second-factor` | 🔑 | ¿Debo activar passkey o 2FA? `{ mode, required, hasFactor, mustEnrollNow, graceEndsAt, recommended, blocked }`. Se puede consultar aunque la cuenta esté limitada |
| `GET /security-events` | 🔑 | Historial de seguridad propio: inicios de sesión raros, bloqueos, dispositivos (país y dispositivo, sin IPs) |
| `POST /2fa/setup` · `/2fa/confirm` · `/2fa/disable` · `/2fa/backup-codes` | 🔑 | Activar, desactivar y regenerar respaldos del 2FA |
| `POST /google/link` · `DELETE /google` | 🔑 | Vincular o desvincular Google |

## Usuarios — `/api/users` (🔑)

| Ruta | Para qué |
|---|---|
| `GET /me` · `PATCH /me` | Ver y editar el propio perfil |
| `POST /me/password` | Cambiar contraseña (cierra las demás sesiones) |

## Módulos de negocio

Detalle y reglas de cada uno en el README de su módulo (`apps/api/src/modules/<modulo>/README.md`). Pendientes (fases 5 y 6): `subscriptions` y `domains`.

**Errores con código** (para que el panel los traduzca): `PLAN_LIMIT_REACHED` (403, trae `limit` y `max`), `SLUG_TAKEN` (409),
`TEMPLATE_NEEDS_PLAN` (400, trae `minPlan`), `OUT_OF_STOCK` (409, trae `line`), `MEDIA_IN_USE` (409), `DUPLICATE_REFERENCE` (409).

### Planes — `/api/plans` (🌐)
| Ruta | Qué hace |
|---|---|
| `GET /` | Planes que se ofrecen, con límites, precios (centavos por período) y `billingEnabled` (false en la beta) |

### Plantillas — `/api/templates` (🌐)
| Ruta | Qué hace |
|---|---|
| `GET /?category=` | Galería (sin categoría: todas las de sitio). Destacadas primero |
| `GET /:id` | Detalle con páginas y campos editables de cada sección |

### Sitios — `/api/sites` (👤 emprendedor; solo el dueño)
| Ruta | Qué hace |
|---|---|
| `GET /mine` | Mis sitios |
| `GET /slug-check?slug=` | Si el slug sirve y está libre (con el motivo si no) |
| `POST /` | Crear (`name`, `slug`, `category`, `templateId`, `locales?`). Límite de sitios del plan |
| `GET /:id` · `PATCH /:id` | Ver y editar (`name`, `templateId` de la misma categoría, `theme`, `locales`) |
| `POST /:id/publish` · `POST /:id/unpublish` | Publicar o volver a borrador |
| `GET /:siteId/content` | Páginas y secciones según la plantilla, con lo guardado y el límite de páginas |
| `PUT /:siteId/content/pages/:pageKey/sections/:sectionKey` | Guardar una sección (`{ content }`, validado contra la plantilla) |
| `PATCH /:siteId/content/pages/:pageKey` | Encender o apagar una página opcional (`{ enabled }`). Límite de páginas del plan |

### Tienda del emprendedor — `/api/sites/:siteId/...` (👤 solo el dueño)
| Ruta | Qué hace |
|---|---|
| `GET·POST /media` · `DELETE /media/:mediaId` | Imágenes (sharp las recodifica; SVG se rechaza). Tope `storageMb` del plan |
| `GET·POST·PATCH·DELETE /catalog/items[/:itemId]` · `POST /catalog/items/bulk` | Productos y servicios con variantes. Tope `items` del plan (también en la carga masiva) |
| `GET·POST·PATCH·DELETE /catalog/categories[/:categoryId]` | Categorías |
| `GET·POST·PATCH·DELETE /locations/places[/:locationId]` | Sedes (tope `locations`) |
| `GET·POST·PATCH·DELETE /locations/zones[/:zoneId]` | Zonas de entrega: centro + radio + costo (tope `deliveryZones`) |
| `GET·POST·PATCH·DELETE /payment-methods[/:methodId]` · `GET /payment-methods/types` | Métodos de cobro; los datos se guardan cifrados |
| `GET /orders[/:orderId]` · `POST /orders/:orderId/{accept,reject,cancel,ship,deliver}` | Pedidos y su máquina de estados. Aceptar descuenta stock; cancelar lo devuelve |
| `GET /payments` · `POST /payments/:reportId/{confirm,reject}` | Reportes de pago: confirmar pasa el pedido a pagado |
| `GET /customers[/:customerId]` | Clientes armados desde los pedidos |
| `GET /leads` · `PATCH /leads/:leadId` | Mensajes del formulario de contacto |

### Público — `/api/public` (🌐)
| Ruta | Qué hace |
|---|---|
| `GET /sites/resolve?host=` | `SiteData` del sitio de ese host (solo publicado, no suspendido y con la cuenta activa). Con cache |
| `GET /catalog?host=&page=&category=&q=` · `GET /catalog/items/:slug?host=` | Catálogo visible (paginado; página fuera de rango llega vacía con `pageCount`) y ficha |
| `POST /delivery/quote?host=` | Cobertura y costo de envío de un punto (lo calcula el API) |
| `POST /orders?host=` 🤖 | Crea el pedido como invitado; devuelve el token del enlace **una sola vez** |
| `GET /orders/:token?host=` · `POST /orders/:token/cancel` | Seguimiento. Los métodos de cobro aparecen solo con el pedido aceptado |
| `POST /payments/:token?host=` 🤖 | Reporte de pago con comprobante (multipart). Solo con el pedido aceptado; referencia duplicada = 409 |
| `POST /leads?host=` 🤖 | Mensaje del formulario de contacto |

Todo `/api/public` es solo para el cliente `sites` (`@SitesServer()`); el navegador nunca lo llama: pasa por `/store-api` de apps/sites. 🤖 = exige Turnstile.

## Administración — `/api/<ADMIN_API_PREFIX>` (🛡)

Nuevas en la fase 1: `GET /admin/plans` · `PATCH /admin/plans/:code` ⏱ (límites, precios, por defecto; audita antes y después) · `GET /admin/templates` · `PATCH /admin/templates/:id` (activa, destacada) · `GET /admin/sites?q=&status=&suspended=&after=` (por cursor) · `PATCH /admin/sites/:id/suspension`. El ajuste `billing.enabled` enciende el cobro de planes.

Fase 3: `GET·POST·PATCH /admin/payment-method-types` (catálogo de tipos de método de cobro con sus campos; audita con transacción: si no se puede registrar, no cambia).

El prefijo sale de la variable `ADMIN_API_PREFIX` (en desarrollo `admin`; en producción un nombre propio y poco obvio, mínimo 8 caracteres: el servidor no arranca con uno obvio). Las rutas de abajo se escriben con `/admin` por ser el valor de desarrollo. Las marcadas ⏱ piden **2FA reciente** (últimos 5 min): si no, `403 RECENT_TWO_FACTOR_REQUIRED` y se llama a `POST /api/auth/reverify/code` o a `/reverify/passkey` (ver [FRONTEND-SEGURIDAD.md](FRONTEND-SEGURIDAD.md) §8.1).

| Ruta | Para qué |
|---|---|
| `GET /security` · `POST /security` ⏱ · `DELETE /security/:id` ⏱ | Bloqueos (IP, CIDR, país, usuario, correo, dominio) |
| `GET /settings` · `PUT /settings/:key` ⏱ · `DELETE /settings/:key` ⏱ | Ajustes de la plataforma (API key de Resend, remitente). Los secretos se guardan cifrados y salen enmascarados (`re_••••ail9`) |
| `POST /settings/mail/test` | Envía un correo de prueba al propio admin con la configuración actual; responde `{ ok, to, error }` |
| `GET /audit` | Auditoría con filtros (`userId`, `action`, `resource`, `ip`, `anonymous=true`, `from`, `to`, `page`). Los eventos sin usuario se borran a los 5 días |
| `POST /security/from-log` ⏱ | Bloquea la IP de un evento de la auditoría (`{ auditLogId, reason?, hours? }`); no deja bloquear la IP del propio admin |
| `GET /users` · `PATCH /users/:id/status` ⏱ | Listar usuarios; suspender (corta el acceso al instante y cierra sesiones) o reactivar |

## Salud

`GET /api/health` (🌐, sin cabeceras de app): estado del servicio, para monitoreo.
