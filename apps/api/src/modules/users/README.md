# users
Perfil propio del usuario autenticado.

- GET/PATCH /api/users/me: ver y editar nombre/teléfono.
- POST /api/users/me/password: cambiar contraseña (cierra las demás sesiones).

El id del usuario sale siempre del token, nunca de la URL ni del body. Services: profile, change-password, fachada users.service.

**Estructura:** `controllers/` (rutas por acceso: `private/user`), `contracts/` (`dto/` lo que entra, `resources/` lo que sale) y `services/` (fachada + perfil y contraseña). Cada carpeta tiene su README.
