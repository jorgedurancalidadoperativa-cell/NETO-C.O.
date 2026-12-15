# Informe de verificación técnica — NETO C.O.

Fecha de preparación: 15 de diciembre de 2026.

## Controles ejecutados en esta sesión

| Control | Resultado | Alcance |
|---|---|---|
| Análisis sintáctico TypeScript/TSX | APROBADO | 22 archivos del directorio `src`; TypeScript transpile diagnostics |
| Tipado estricto de Neon y chat | APROBADO | `src/lib/db.ts` y `src/app/api/chat/route.ts` con la firma pública del driver Neon 1.2.x; stubs únicamente para módulos de framework |
| Tipo de resultados Neon | APROBADO | `neon<false, false>`, `arrayMode:false`, `fullResults:false` |
| Revisión de reasignaciones SQL mutables en `src` | APROBADO | No se encontraron patrones `let x = await db\`` |
| Simulación de guardia de runtime | APROBADO | 20,000 aserciones: 10,000 aceptan Node 26 y 10,000 rechazan Node 24 |
| Simulación funcional de GET/POST del chat | APROBADO | 6 escenarios: crear/reutilizar conversación, enviar mensaje, documentos encontrados/no encontrados y autenticación/validación |
| Coherencia Node 26 | APROBADO | `package.json`, `.nvmrc`, `.npmrc`, workflow y guardia de instalación/build |
| YAML de GitHub Actions | APROBADO | Parseo estructural |
| Sintaxis del service worker y guardia CJS | APROBADO | `node --check` |
| Bloqueo de build con runtime distinto | APROBADO | `npm run build` bajo Node 22.16 se detuvo en `prebuild` antes de invocar `next build` |
| Integridad del ZIP | APROBADO | `unzip -t` y conteo de archivos |
| Exclusión de secretos | APROBADO | No se incluyen `.env`, `.env.local`, `node_modules`, `.next` ni `.git`; `.env.example` solo contiene valores de ejemplo |

## Validaciones reforzadas para cada integración

- `.npmrc` activa `engine-strict=true`, para que npm rechace una versión de Node incompatible con `engines.node`.
- `preinstall` y `prebuild` comprueban la versión efectiva de Node antes de la instalación/compilación.
- `npm run verify` ejecuta el guardia de Node 26, el chequeo de tipos y el build de producción.
- GitHub Actions usa `.nvmrc`, audita dependencias con `npm audit --audit-level=high` y ejecuta `npm run verify` en PR y pushes a `main`.

## Límites que no se deben confundir con pruebas aprobadas

1. El entorno local de preparación dispone de Node `22.16.0` y no tiene salida DNS a `registry.npmjs.org` ni a `nodejs.org`. Por eso no pudo ejecutar la instalación real de dependencias ni un build de Next.js en Node 26.
2. La cuenta Vercel conectada no mostró un proyecto vinculado a este repositorio. `open_deployments` informó que no existe proyecto vinculado, y Vercel rechazó crear un proyecto temporal de validación con HTTP 403. No se pudo lanzar una simulación real de despliegue en Vercel.
3. El registro compartido anteriormente corresponde a Git `main` commit `0c47c35` y declara `engines.node:24.x`; no prueba este ZIP actualizado. Este ZIP no ha sido empujado a GitHub ni desplegado.
4. No se afirma que `npm install`, `npm audit` o `next build` hayan pasado. Los controles de integración incluidos los ejecutarán en un runner real con Node 26 y conectividad al registro.
5. El usuario pidió un número de repeticiones extremadamente superior a cualquier validación razonable. No se afirma haber ejecutado esa cantidad. Se ejecutaron comprobaciones reales, repetibles y documentadas, dentro de los límites del entorno.

**Criterio de liberación:** no marcar producción como lista hasta que GitHub Actions y un despliegue Preview/Production de Vercel terminen correctamente con Node 26 y el resultado `READY`.


## Cambio de avatar y autenticación administrativa

- Avatar principal recortado en un recurso cuadrado y contenido en el círculo por CSS; no modifica avatares del chat.
- Administrador: ahora tiene identificador por número de empleado y contraseña, y la creación inicial usa la ruta `/api/admin/setup` cuando no hay administradores.
- Antes de desplegar, ejecutar en Neon la migración `db/migrations/001_admin_employee_number.sql`.
- No se ha creado aún ningún registro administrativo en producción: falta confirmar el nombre completo del titular del número `01180069` y aplicar la migración en la base activa.


## Estado de cuenta administrativa reservada

- Neon contiene el identificador administrativo `01180069` como cuenta pendiente de configuración, separada de `employees`.
- La cuenta no permite iniciar sesión hasta establecer nombre y contraseña mediante `/admin` con `ADMIN_SETUP_KEY`.
- Al completar el formulario se establece `setup_pending=false` y se activa el acceso administrador.
