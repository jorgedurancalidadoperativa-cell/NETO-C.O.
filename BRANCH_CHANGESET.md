# Rama de trabajo: `fix/vercel-build-integrity`

Base funcional: `72afdbe1091bd6102f718e1cd9d05c374cf6ff71` (`V.1.1-1`, NETO C.O.).
HEAD revisado más reciente en GitHub: `b4957d8fd358511518fbe7637ef86a774d40d768`; el commit `b4957d8` no contiene diferencias de archivos respecto de `9aaedbe` según la comparación de commits.

La rama `fix/vercel-build-integrity` se creó en el repositorio local de trabajo desde una copia del snapshot de `main`. No se ha publicado en GitHub: el conector de GitHub rechazó la creación de ramas con HTTP 403.

## Objetivo

Evitar que una importación estática de una dependencia npm ausente vuelva a llegar a `next build` sin detectarse antes, como ocurrió con `bcryptjs` en el despliegue antiguo `eca92d1`.

## Cambios de esta rama

- `prebuild` ejecuta el guardia de Node 26, vuelve a verificar el acceso administrativo number-only y ejecuta el nuevo `check-build-integrity.cjs` antes de `next build`.
- El verificador recorre los archivos de código del proyecto, extrae importaciones ESM, CommonJS, dinámicas y de tipos con el parser de TypeScript, valida aliases locales y módulos integrados de Node, exige que los paquetes externos estén declarados directamente y confirma que los módulos estén instalados.
- `test-build-integrity.cjs` contiene fixtures positivos y negativos para comprobar dependencia declarada, dependencia instalada, aliases TypeScript y módulos integrados.
- GitHub Actions usa versiones de acciones fijadas a SHAs completos; instala con Node 26, ejecuta el chequeo de imports, `npm audit`, las pruebas, `tsc --noEmit` y el build de producción.
- Se conserva `bcryptjs` declarado como compatibilidad temporal con archivos heredados, aunque la ruta `/api/admin/setup` actual es un stub HTTP 410 y no importa bcryptjs.

## Estado de validación honesto

- `check-admin-auth.cjs`: validado localmente.
- `check-build-integrity.cjs --manifest-only`: se debe ejecutar sin instalar paquetes y valida declaraciones de dependencias.
- `test-build-integrity.cjs`: se valida con el TypeScript global disponible localmente.
- **No se pudo ejecutar `npm install`, `npm audit`, `tsc --noEmit` integral ni `next build` en este entorno**, porque `registry.npmjs.org` no resolvió por DNS. La compilación completa queda preparada para ejecutarse en GitHub Actions/Vercel con Node 26; no se declara aprobada hasta ver ese resultado.
- No hay `package-lock.json` en la base recibida. No se fabricó uno; el workflow crea el lock temporalmente dentro del job. Para instalaciones idénticas entre despliegues debe generarse y versionarse un lockfile desde un entorno con acceso al registro npm.
- El conector GitHub de esta sesión rechazó escritura/creación de rama con HTTP 403. El cambio se entrega como ZIP de la rama de trabajo; no se afirma que haya sido publicado en GitHub.

## Corrección por ausencia de `.env.example` en Vercel

El build del commit `9aaedbe` falló porque `check-admin-auth.cjs` abría `.env.example` como archivo obligatorio, aunque el repositorio no lo contiene. Se cambió el control para leer esa plantilla solo cuando exista; las comprobaciones críticas de UI, API, sesión, esquema, Node 26 y bcrypt siguen siendo obligatorias. Se añadió un test de integración que ejecuta el script mediante un proceso Node aislado sobre una copia temporal sin `.env.example`, reproduciendo el checkout de Vercel; también prueba plantilla correcta y rechazo de `ADMIN_SETUP_KEY` heredada. El test está integrado a `prebuild` y `npm run verify`.
