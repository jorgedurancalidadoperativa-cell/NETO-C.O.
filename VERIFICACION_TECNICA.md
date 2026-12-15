# Informe de verificación técnica — NETO C.O.

## Base de esta entrega

- Proyecto base: `NETO_CO_DOS_CORRECCIONES_NODE26.zip`, correspondiente a la línea `V.1.1-1`.
- Commit de GitHub revisado como base: `72afdbe1091bd6102f718e1cd9d05c374cf6ff71`.
- Se conservan Next.js 15.5.29, React 19.1.10, Node.js 26.x, Neon, PWA, almacenamiento privado, biblioteca de documentos, chat, avatar DEMIAN dentro del círculo y acceso administrativo por el número reservado `01180069`.
- No se cambió el esquema de Neon ni se ejecutaron migraciones en esta entrega.

## Problema que corrige

El build que falló estaba construyendo el commit `eca92d1`, cuyo `src/app/api/admin/setup/route.ts` importaba `bcryptjs`, aunque el `package.json` de ese mismo commit no declaraba la dependencia. El log confirma Node.js `v26.15.0` y Next.js `15.5.29`; el error era resolución de módulo, no incompatibilidad de runtime.

En la base más reciente, `package.json` declara `bcryptjs` y la ruta antigua `/api/admin/setup` está retirada con HTTP 410 y no importa ese paquete. Se añadió un guardia general para prevenir que futuras importaciones npm sin dependencia declarada o instalada lleguen al bundle sin validarse.

## Cambios de esta rama de trabajo

- Rama prevista: `fix/vercel-build-integrity`.
- `prebuild` comprueba Node 26, vuelve a validar la política administrativa sin contraseña/correo y ejecuta `scripts/check-build-integrity.cjs` antes de `next build`.
- El verificador inspecciona imports ESM, CommonJS, dinámicos y de tipos en los archivos de código del proyecto.
- Los imports npm deben estar declarados directamente en `dependencies`, `devDependencies`, `optionalDependencies` o `peerDependencies`.
- Con dependencias instaladas, el verificador exige que TypeScript resuelva cada paquete. También valida imports locales, aliases configurados y módulos integrados de Node.
- `scripts/test-build-integrity.cjs` prueba escenarios de dependencia válida, dependencia solo transitiva/no declarada, paquete declarado pero ausente, alias TypeScript y módulo integrado.
- GitHub Actions utiliza SHAs completos para `actions/checkout` y `actions/setup-node`; la matriz ejecuta Node 26, instala dependencias, valida imports, ejecuta `npm audit`, pruebas, typecheck y build.
- Se conserva el endpoint de setup como stub 410 y el login administrativo por número.

## Resultados ejecutados en este entorno

| Control | Resultado | Alcance |
|---|---|---|
| `scripts/check-admin-auth.cjs` | APROBADO | UI/API/schema number-only; setup HTTP 410; no imports bcryptjs en `src` |
| `scripts/test-admin-access.cjs` | APROBADO | 110,018 aserciones de la lógica real aislada del login |
| `scripts/check-build-integrity.cjs --manifest-only` | APROBADO | 31 archivos de código y 81 imports estáticos; dependencias npm presentes en el manifiesto |
| `scripts/test-build-integrity.cjs` | APROBADO | Fixtures positivos/negativos para paquete declarado/instalado, dependencia ausente, alias y builtin |
| JSON de `package.json` | APROBADO | Sintaxis y scripts verificados |
| Integridad del ZIP nuevo | Pendiente de empaquetado final | Se verificará con `unzip -t` y SHA-256 antes de entregar |

## Controles que no se declaran aprobados

- El entorno de trabajo usa Node.js `22.16.0`, no Node 26.
- `registry.npmjs.org` no resuelve por DNS desde este entorno. Por ello no se pudo hacer `npm install`, `npm audit`, `npm run typecheck` completo ni `next build` en Node 26.
- El verificador se probó con fixtures que simulan una instalación correcta y una dependencia ausente; la comprobación completa de todas las dependencias reales queda para CI/Vercel después de instalar los paquetes.
- La base recibida no contiene `package-lock.json`. No se inventó un lockfile. El workflow ejecuta `npm install`, que genera un lock temporal dentro del job. Para reproducibilidad entre ejecuciones hay que generar y versionar el lockfile desde un entorno con conexión al registry; después cambiar a `npm ci`.
- El conector de GitHub devolvió HTTP 403 al intentar crear una rama remota. Por tanto, el contenido se entrega en ZIP y no se afirma que se haya empujado a GitHub.
- El acceso de Vercel de esta sesión no mostró un proyecto Git vinculado, así que tampoco se declara que el commit nuevo ya haya sido desplegado.

## Liberación

La versión no debe marcarse READY hasta que GitHub Actions y Vercel muestren el mismo commit y aprueben la instalación, chequeo de imports, auditoría de dependencias, pruebas, tipado y build de producción en Node 26. Configure como required status check el job `Node 26, imports, tests, audit, types and production build` para `main` y active Deployment Checks en Vercel para bloquear la promoción de una build que no apruebe los checks.
