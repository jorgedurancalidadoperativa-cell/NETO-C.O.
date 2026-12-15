# Corrección del acceso administrativo NETO C.O.

## Cambio aplicado

Se ajustó únicamente `src/lib/session.ts`.

- Si `SESSION_SECRET` existe y tiene al menos 32 caracteres, se sigue usando como antes.
- Si no existe o es demasiado corto, se deriva una clave HMAC-SHA256 estable desde `DATABASE_URL`, que es una credencial privada disponible únicamente en el servidor.
- La clave derivada tiene un identificador de propósito y versión (`NETO-CO/session-signing-key/v1`) para evitar reutilización accidental en otros fines.
- No se cambia la validación del número de administrador `01180069`, la tabla `app_admins`, el diseño ni los demás módulos.

## Condición para que funcione

La aplicación debe tener `DATABASE_URL` configurada en el entorno de producción (ya es necesaria para consultar Neon). Una variable `SESSION_SECRET` válida sigue teniendo prioridad.

Si se rota el valor de `DATABASE_URL` y no se configura `SESSION_SECRET`, las sesiones anteriores dejarán de validar y el usuario deberá ingresar nuevamente.

## Estado de validación

La modificación es localizada y el paquete ZIP fue verificado por integridad. No se pudo publicar automáticamente el cambio en GitHub/Vercel desde esta sesión porque la integración devolvió permiso 403 al intentar actualizar el archivo. Por tanto, este paquete todavía requiere incorporarse al repositorio y desplegarse antes de que el cambio esté activo en producción.
