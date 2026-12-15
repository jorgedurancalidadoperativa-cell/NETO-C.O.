# Informe de verificación técnica — NETO C.O.

Fecha de preparación: 15 de diciembre de 2026.

## Cambios de autenticación administrativa

- La ruta `/api/admin/login` recibe únicamente `employeeNumber`.
- Solo permite entrar si el número existe en `app_admins` y el registro tiene `status = 'active'`.
- Se retiró el formulario de configuración inicial y la ruta `/api/admin/setup`.
- Se eliminaron los campos de correo y contraseña del esquema administrativo y de la respuesta de sesión.
- El paquete `bcryptjs` fue eliminado porque ya no existe autenticación por contraseña.
- `scripts/verify-admin-access.cjs` se ejecuta dentro de `npm run verify` y bloquea regresiones que vuelvan a introducir correo/contraseña o el endpoint de configuración antigua.
- Se conserva limitación de intentos fallidos y la sesión HTTP-only con expiración.
- `01180069` está provisionado como administrador activo en Neon y no aparece en `employees`.

## Controles ejecutados

| Control | Resultado | Alcance |
|---|---|---|
| Análisis sintáctico TypeScript/TSX | APROBADO | 21 archivos del directorio `src` |
| Tipado estricto de login/status | APROBADO | Rutas API modificadas; stubs únicamente para framework/Neon |
| Prueba funcional de login | APROBADO | Número autorizado, vacío, no registrado y rate-limit |
| Revisión de interfaz administrativa | APROBADO | Solo campo número; sin correo, contraseña ni clave de setup |
| Retiro de endpoint viejo | APROBADO | `/api/admin/setup` no existe |
| Guardia de regresión de autenticación | APROBADO | `scripts/verify-admin-access.cjs` valida UI, API, sesión, esquema y variables de entorno |
| Cuenta de Neon | APROBADO | `01180069`, activa, sin email/password hash y separada de employees |
| Migración SQL | APROBADO | Columnas legacy retiradas después de comprobar que estaban vacías |
| Node.js | APROBADO | La configuración existente mantiene Node 26.x |

## Límites

- No se ejecutó `npm install` ni `next build` completo en esta sesión porque el runtime disponible es Node 22.16.0 y el proyecto exige Node 26.
- La publicación de esta corrección debe pasar por Vercel con Node 26 para confirmar el build definitivo.

## Seguridad

El número de empleado no es un factor de autenticación secreto. Si se usa como única condición, una persona que conozca `01180069` puede intentar acceder al panel. Debe protegerse `/admin` adicionalmente mediante Vercel Protection, acceso privado o restricción de red.
