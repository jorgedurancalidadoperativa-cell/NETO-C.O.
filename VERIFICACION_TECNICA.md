# Informe de verificación técnica — NETO C.O.

## Base y alcance
- Base de trabajo: `NETO_CO_AVATAR_ADMIN_01180069_NODE26.zip`, SHA-256 de la base `80113bcb8023566157d2c27524a654f7352e35ad335ee7eb735bed1576ad0c92`.
- Es la versión que el usuario confirmó desplegada correctamente antes del cambio de acceso administrativo.
- Se conservaron identidad visual, avatar de DEMIAN dentro del círculo, PWA, chat, biblioteca documental, carga/versionado de documentos, almacenamiento privado y módulos existentes.
- Node.js se mantiene fijado en 26.x.
- El error aportado por el usuario se reprodujo a nivel de fuente: el endpoint `api/admin/setup/route.ts` conservaba un import de `bcryptjs` mientras la entrega fallida había eliminado la dependencia. Se corrigen ambas partes y se incluye una validación anti-regresión.

## Resultados comprobados en esta sesión

| Control | Resultado | Alcance |
|---|---|---|
| ZIP base | APROBADO | Extracción de la versión que el usuario confirmó como desplegada |
| Pruebas del helper real de acceso | APROBADO | 110,018 aserciones sobre el módulo que usa el endpoint |
| Control anti-regresión administrativo | APROBADO | Formulario, login API, endpoint setup 410, estado, sesión, esquema, bcrypt y separación de roles |
| Sintaxis TypeScript/TSX | APROBADO | 23 archivos del árbol `src` con TypeScript 5.8.3 `transpileModule` |
| Tipado estricto focalizado | APROBADO | Rutas administrativas, empleados, login, sesión, helper de acceso, Neon DB y utilidades HTTP; stubs declarativos solo para módulos externos no instalados |
| Scripts CJS | APROBADO | `node --check` en guardia de Node, test y control anti-regresión |
| `package.json` y runtime | APROBADO | Manifest válido; `engines.node=26.x`; `bcryptjs` sigue disponible por compatibilidad |
| GitHub Actions YAML | APROBADO | Workflow parseado y job `verify` detectado |
| Migración Neon | APROBADO | Migración number-only aplicada dos veces sin error; idempotente en la base conectada |
| Cuenta administrativa Neon | APROBADO | `01180069` activo, employee_number obligatorio, sin duplicado en employees |
| Consulta real de autorización | APROBADO | Neon devolvió el administrador para 01180069; el control de importación rechazó ese número como colaborador y aceptó un número ordinario sin conflicto |
| Integridad del ZIP final | APROBADO | 78 entradas; `unzip -t` sin errores; SHA-256 verificado externamente; sin secretos ni artefactos de build |

## Pruebas funcionales modeladas

El helper utilizado directamente por la ruta de login se ejecutó con dependencias simuladas:
- Aceptar el número `01180069`, preservando el cero inicial.
- Recortar espacios exteriores e interiores.
- Rechazar vacío, letras, menos de 5 dígitos y más de 32 dígitos.
- Bloquear la consulta cuando la IP ya está limitada.
- Registrar un fallo si el número no está autorizado.
- Autenticar un número registrado y limpiar los intentos previos.
- 110,000 aserciones deterministas adicionales para entradas válidas e inválidas.

Las consultas relevantes también se probaron en la base Neon activa: coincidencia del administrador, reserva del número frente al padrón de colaboradores y ausencia de conflicto para un número de colaborador ordinario.

## Prevención específica del error Vercel `Can't resolve 'bcryptjs'`

- `bcryptjs` se conserva en `dependencies` como salvaguarda temporal si un archivo heredado aún permanece en GitHub por una actualización parcial del repositorio.
- Ningún archivo activo de `src` importa `bcryptjs`.
- `src/app/api/admin/setup/route.ts` permanece deliberadamente como endpoint retirado: responde HTTP 410 y no importa paquetes ni consulta columnas antiguas.
- `npm run check:admin-auth` comprueba que no reaparezca el formulario de correo/contraseña, que el endpoint setup siga retirado, que la dependencia de compatibilidad esté presente y que no existan imports antiguos.

## Cambios de acceso

- `/admin` solicita únicamente número de empleado.
- `/api/admin/login` valida el número contra `app_admins` y crea una cookie de sesión `HttpOnly`.
- El login de colaboradores bloquea cualquier número activo de `app_admins`.
- La importación y alta de colaboradores impide registrar el número de un administrador activo.
- La tabla `app_admins` ya no utiliza email, password_hash ni setup_pending.
- El límite de intentos administrativos es de 8 fallos por IP en 15 minutos, con bloqueo de 15 minutos.

## Límites que no se deben presentar como aprobados

1. El entorno local dispone de Node `22.16.0`, no de Node 26. Se ejecutó `npm run build` y se comprobó que la guardia detiene la ejecución antes de invocar Next.js. Esto prueba la guardia de runtime, no una compilación de Next en Node 26.
2. No se ejecutaron en esta sesión una instalación npm completa, `npm audit` ni un build completo de Next.js en Node 26.
3. La consulta de Vercel para `jorgedurancalidadoperativa-cell/NETO-C.O.` devolvió que no existe proyecto vinculado en el ámbito accesible; no se pudo ejecutar una simulación remota de Preview.
4. El tipado estricto ejecutado fue focalizado con stubs de declaraciones para módulos externos ausentes; no sustituye `npm run typecheck` completo con dependencias reales.

**Criterio de liberación:** no declarar READY hasta que GitHub Actions y Vercel ejecuten instalación, `npm audit`, typecheck completo y `next build` en Node 26.
