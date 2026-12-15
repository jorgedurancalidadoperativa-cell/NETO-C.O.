# Configuración requerida para bloquear despliegues no verificados

El código incorpora el control de calidad, pero GitHub y Vercel deben configurarse para exigir sus resultados. La presencia de un workflow por sí sola no impide que Vercel comience a construir en paralelo.

## 1. Proteger `main` en GitHub

En el repositorio `jorgedurancalidadoperativa-cell/NETO-C.O.`:

1. Abre **Settings → Rules → Rulesets** (o Branches → Branch protection rules, según la interfaz disponible).
2. Crea una regla dirigida a la rama `main`.
3. Activa **Require a pull request before merging**.
4. Activa **Require status checks to pass before merging**.
5. Después de que este workflow se ejecute una vez, selecciona el check del job `Node 26, imports, tests, audit, types and production build`.
6. Guarda la regla.

Esto impide integrar cambios a `main` mientras fallen instalación, imports, auditoría, pruebas, TypeScript o build. No habilites bypass general para automatizaciones no revisadas.

## 2. Bloquear promoción de producción en Vercel

En el proyecto Vercel conectado al mismo repositorio:

1. Abre **Settings → Deployment Checks**.
2. Añade el check de GitHub Actions del workflow NETO C.O.
3. Márcalo como requerido para la promoción al entorno de producción.
4. Guarda y comprueba en un Preview que Vercel recibe el resultado del commit correcto.

Si tu plan/proyecto no ofrece Deployment Checks, conserva como mínimo la protección de `main` en GitHub y no promuevas manualmente un Preview con checks fallidos.

## 3. Ajustes de compilación

- Framework: Next.js.
- Production Branch: `main`.
- Node.js: `26.x` en `package.json` (`engines.node`) y `.nvmrc`.
- Build Command: `npm run build` (o detección automática de Next.js).
- No configures una instalación personalizada que omita dependencias de desarrollo; `typescript` se utiliza durante `prebuild` y TypeScript forma parte del build.

## 4. Señales que debe mostrar el siguiente build

Antes de empezar a compilar Next, el log debe incluir:

```text
NETO C.O. build runtime confirmed: Node.js v26.x.x
NETO C.O. build-integrity check PASSED (installed-module resolution): ...
Build source: main @ <SHA del commit que está construyendo Vercel>
```

Si `Build source` no es el mismo SHA que `main` en GitHub, detén la liberación: Vercel está construyendo otro commit o rama.

## 5. Advertencia no bloqueante ya observada

`npm warn Unknown env config "cache-dir"` no fue la causa del error `bcryptjs`. No existe esa clave en el `.npmrc` incluido. Si persiste, revisa las variables de entorno de instalación del proyecto Vercel y elimina la variable `NPM_CONFIG_CACHE_DIR`/`npm_config_cache_dir` que esté inyectando una opción obsoleta; no cambies `.npmrc` para silenciarla.
